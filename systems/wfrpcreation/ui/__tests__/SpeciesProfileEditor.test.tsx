// @vitest-environment happy-dom
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SpeciesProfileEditor } from '../SpeciesProfileEditor';

import '@/lib/test/install-systems';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { fieldFingerprint } from '@/lib/utils/content/edit-patch';

vi.mock('@/components/ui/select-field', () => ({
    SelectField: ({
        value,
        options,
        onValueChange,
        'aria-label': label,
    }: {
        value: string;
        options: { value: string; label: string }[];
        onValueChange: (v: string) => void;
        'aria-label'?: string;
    }) => (
        <select
            aria-label={label}
            value={value}
            onChange={(e) => onValueChange(e.target.value)}
        >
            <option value="">-</option>
            {options.map((o) => (
                <option key={o.value} value={o.value}>
                    {o.label}
                </option>
            ))}
        </select>
    ),
}));

const mutate = vi.hoisted(() => vi.fn());

const failed = vi.hoisted(() => ({ on: false }));

const guard = vi.hoisted(() => vi.fn());

vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useUnsavedChangesGuard: guard,
}));

vi.mock('@/systems/wfrpcareers/hooks', () => ({
    useCareers: () => ({
        data: [
            { id: 'ca', name: 'Soldier' },
            { id: 'cb', name: 'Scribe' },
        ],
    }),
}));

vi.mock('@/lib/hooks/feats', () => ({
    useFeats: () => ({ data: [{ id: 'f0', name: 'Hardy' }] }),
}));

vi.mock('@/systems/wfrpcreation/hooks/useRaceProfiles', async (orig) => ({
    ...(await orig<object>()),
    useRaceProfiles: () =>
        failed.on
            ? { isPending: false, error: new Error('offline') }
            : {
                  isPending: false,
                  data: [
                      {
                          raceId: 'r1',
                          profile: {
                              mods: {},
                              move: 4,
                              fate: 2,
                              extraWounds: 0,
                              talents: [],
                              randomTalentCount: 0,
                              randomTalents: [],
                              careerTable: [
                                  { max: 50, careerId: 'ca' },
                                  { max: 100, careerId: 'cb' },
                              ],
                          },
                      },
                  ],
              },
    useSaveRaceProfile: () => ({
        mutateAsync: mutate,
        isPending: false,
        error: null,
    }),
}));

const mount = () =>
    render(<SpeciesProfileEditor campaignId="c1" raceId="r1" />, {
        wrapper: ConfirmProvider,
    });

const save = () =>
    screen.getByRole('button', {
        name: 'wfrpCreation.editor.save',
    }) as HTMLButtonElement;

beforeEach(() => {
    mutate.mockResolvedValue({ raceId: 'r1', profile: {} });
});

afterEach(() => {
    cleanup();
    mutate.mockReset();
});

describe('SpeciesProfileEditor', () => {
    it('asks before unsaved profile changes are left, and only then', () => {
        mount();

        expect(guard).toHaveBeenLastCalledWith(false);

        fireEvent.click(
            screen.getAllByRole('button', {
                name: 'wfrpCreation.editor.addRow',
            })[0]
        );

        expect(guard).toHaveBeenLastCalledWith(true);
    });

    it('saves a valid profile through useSaveRaceProfile', () => {
        mount();

        expect(save().disabled).toBe(false);

        fireEvent.click(save());

        expect(mutate).toHaveBeenCalledWith(
            expect.objectContaining({
                raceId: 'r1',
                profile: expect.objectContaining({
                    move: 4,
                    careerTable: [
                        { max: 50, careerId: 'ca' },
                        { max: 100, careerId: 'cb' },
                    ],
                    _base: { profile: expect.any(String) },
                }),
            })
        );
    });

    it('adds and removes table rows', () => {
        mount();

        fireEvent.click(
            screen.getAllByRole('button', {
                name: 'wfrpCreation.editor.addRow',
            })[0]
        );

        expect(
            screen.getAllByLabelText(/wfrpCreation.editor.career \d/)
        ).toHaveLength(3);
        expect(save().disabled).toBe(true);

        fireEvent.click(
            screen.getByRole('button', {
                name: 'wfrpCreation.editor.removeRow 3',
            })
        );

        expect(
            screen.getAllByLabelText(/wfrpCreation.editor.career \d/)
        ).toHaveLength(2);
        expect(save().disabled).toBe(false);
    });

    it('blocks save when limits are not ascending', () => {
        mount();

        const first = screen.getByLabelText('wfrpCreation.editor.max 1');

        fireEvent.change(first, { target: { value: '100' } });
        fireEvent.blur(first);

        expect(
            screen.getByText('wfrpCreation.editor.errors.tableAscending')
        ).toBeTruthy();
        expect(save().disabled).toBe(true);
    });

    it('saves edited appearance in the profile payload', () => {
        mount();

        const base = 'wfrpCreation.story.appearance';

        expect(
            screen.getByRole('region', { name: `${base}.title` })
        ).toBeTruthy();

        fireEvent.change(screen.getByLabelText(`${base}.ageBase`), {
            target: { value: '14' },
        });
        fireEvent.blur(screen.getByLabelText(`${base}.ageBase`));

        for (const [group, colour] of [
            [`${base}.eyes`, 'wfrpCreation.story.colours.blue'],
            [`${base}.hair`, 'wfrpCreation.story.hairColours.blue'],
        ]) {
            fireEvent.click(
                within(screen.getByRole('group', { name: group })).getByRole(
                    'button',
                    { name: colour }
                )
            );
        }

        fireEvent.click(save());

        expect(mutate).toHaveBeenCalledWith(
            expect.objectContaining({
                profile: expect.objectContaining({
                    appearance: {
                        age: { base: 14, dice: 0 },
                        heightCm: { base: 0, dice: 0 },
                        eyes: ['blue'],
                        hair: ['blue'],
                    },
                }),
            })
        );
    });
});

describe('SpeciesProfileEditor while its save runs', () => {
    it('keeps the later edit, stays unsaved and stands on what was stored', async () => {
        let land = () => {};

        let first: Record<string, unknown> = {};

        mutate.mockImplementationOnce(({ profile }) => {
            const { _base, ...stored } = profile;

            first = stored;

            return new Promise((resolve) => {
                land = () => resolve({ raceId: 'r1', profile: stored });
            });
        });

        mount();

        const type = (value: string) => {
            const move = screen.getByLabelText('wfrpCreation.editor.move');

            fireEvent.change(move, { target: { value } });
            fireEvent.blur(move);
        };

        type('5');
        fireEvent.click(save());
        type('6');
        await act(async () => land());

        expect(screen.queryByText('wfrpCreation.editor.saved')).toBeNull();
        expect(guard).toHaveBeenLastCalledWith(true);

        await act(async () => void fireEvent.click(save()));

        expect(mutate.mock.calls[1]![0].profile._base).toEqual({
            profile: fieldFingerprint(first),
        });
        expect(screen.getByText('wfrpCreation.editor.saved')).toBeTruthy();
    });
});

describe('SpeciesProfileEditor without the stored profile', () => {
    afterEach(() => {
        failed.on = false;
        cleanup();
    });

    it('cannot save the defaults over it', () => {
        failed.on = true;
        mount();

        expect(screen.getByText('offline')).toBeTruthy();
        expect(
            screen.getByRole('button', { name: /editor\.save|Save|Зберегти/ })
        ).toHaveProperty('disabled', true);
    });
});
