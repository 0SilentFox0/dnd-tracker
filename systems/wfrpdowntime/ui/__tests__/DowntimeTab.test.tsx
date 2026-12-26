// @vitest-environment happy-dom

import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DowntimeTab } from '../DowntimeTab';

import '@/lib/test/install-systems';
import { sheetFixture } from '@/components/character-profile/__tests__/sheet-fixture';
import { ProfileProvider } from '@/components/character-profile/ProfileContext';
import { ConfirmContext, KeptDraftsProvider } from '@/lib/hooks/common';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { dynamicTextRef } from '@/lib/i18n/translate/text-ref';
import type { CharacterSheet } from '@/types/characters/sheet';

enableRealIntl();

const mocks = vi.hoisted(() => ({
    character: { data: undefined as unknown },
    save: vi.fn<(body: object) => Promise<boolean>>(async () => true),
    rules: undefined as unknown,
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignRules: () => ({ data: mocks.rules }),
}));

vi.mock('@/lib/hooks/characters', () => ({
    useCharacter: () => mocks.character,
    useCharacters: () => ({
        data: [
            { id: 'ch', name: 'Я' },
            { id: 'p2', name: 'Друг' },
        ],
    }),
}));
vi.mock('@/systems/wfrpdowntime/hooks', async (orig) => ({
    ...(await orig<object>()),
    useDowntime: () => ({ mutateOk: mocks.save, isPending: false }),
}));

const ailment = { id: 'a1', kind: 'disease', daysLeft: 5, label: 'Лихоманка' };

interface Setup {
    isDM?: boolean;
    downtime?: Record<string, unknown>;
}

const tab = ({ isDM = false, downtime }: Setup = {}) => {
    mocks.character.data = {
        characteristics: {
            base: {},
            advances: {},
            skillAdvances: {},
            talents: {},
            ledger: [],
            ...(downtime ? { downtime } : {}),
        },
    };

    const sheet = {
        ...sheetFixture,
        system: 'wfrp',
        viewer: { isDM, isOwner: !isDM },
        wfrp: {
            characteristics: [],
            skills: [
                {
                    key: 'athletics',
                    characteristic: 'ag',
                    target: 30,
                    advances: 1,
                    trained: true,
                    kind: 'basic',
                },
            ],
        },
    } as unknown as CharacterSheet;

    return (
        <ProfileProvider
            campaignId="c"
            characterId="ch"
            sheet={sheet}
            canEdit={false}
        >
            <DowntimeTab />
        </ProfileProvider>
    );
};

const show = (ui: ReactNode) => (
    <ConfirmContext.Provider value={async () => false}>
        {ui}
    </ConfirmContext.Provider>
);

const mount = (setup?: Setup) => render(show(tab(setup)));

describe('DowntimeTab', () => {
    beforeEach(() => {
        mocks.save.mockClear();
        mocks.rules = undefined;
    });

    afterEach(cleanup);

    it('owner sees the endeavour picker and ailments without edit controls', () => {
        mount({ downtime: { ailments: [ailment] } });

        expect(screen.getByText(/Лихоманка/)).toBeTruthy();
        expect(
            screen.queryByRole('button', { name: 'Додати недугу' })
        ).toBeNull();
        expect(screen.getByRole('combobox', { name: 'Заняття' })).toBeTruthy();
    });

    it('DM can add an ailment', () => {
        mount({ isDM: true });

        expect(
            screen.getByRole('button', { name: 'Додати недугу' })
        ).toBeTruthy();
    });

    it('owner saves the endeavour without ailments', () => {
        mount({
            downtime: { endeavour: { kind: 'rest', params: {} }, ailments: [] },
        });
        fireEvent.click(screen.getAllByRole('button', { name: 'Зберегти' })[0]);

        expect(mocks.save).toHaveBeenCalledWith({
            endeavour: { kind: 'rest', params: {} },
        });
    });

    it('DM save omits ailments that were not edited', () => {
        mount({
            isDM: true,
            downtime: {
                endeavour: { kind: 'rest', params: {} },
                ailments: [ailment],
            },
        });
        fireEvent.click(screen.getAllByRole('button', { name: 'Зберегти' })[0]);

        expect(mocks.save).toHaveBeenCalledWith({
            endeavour: { kind: 'rest', params: {} },
        });
    });

    it('a DM saving ailments does not send the endeavour of the hero', () => {
        mount({
            isDM: true,
            downtime: {
                endeavour: { kind: 'rest', params: {} },
                ailments: [ailment],
            },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Додати недугу' }));
        fireEvent.change(screen.getAllByPlaceholderText('Назва')[1], {
            target: { value: 'Віспа' },
        });
        fireEvent.click(screen.getAllByRole('button', { name: 'Зберегти' })[1]);

        expect(mocks.save).toHaveBeenCalledTimes(1);
        expect(mocks.save.mock.calls[0][0]).not.toHaveProperty('endeavour');
        expect(mocks.save.mock.calls[0][0]).not.toHaveProperty('endeavours');
    });

    it('training endeavour shows the target fields; credit row shows the discount', () => {
        mount({
            downtime: {
                endeavour: {
                    kind: 'train',
                    params: { kind: 'characteristic', key: 'ws' },
                },
                ailments: [],
                training: { kind: 'characteristic', key: 'ws', discount: 10 },
            },
        });

        expect(
            screen.getByRole('combobox', { name: 'Що вивчати' })
        ).toBeTruthy();
        expect(screen.getByRole('combobox', { name: 'Ціль' })).toBeTruthy();
        expect(screen.getByText(/Знижка на навчання \(ws\): -10/)).toBeTruthy();
    });

    it('last period summary translates the event text and skipped state', () => {
        const summary = {
            healed: 3,
            ailments: [],
            event: {
                roll: 2,
                index: 1,
                text: dynamicTextRef('wfrpDowntime.events.2'),
                conditions: [],
            },
        };

        mount({
            downtime: {
                ailments: [],
                lastPeriod: {
                    id: 'p',
                    at: '2026-11-08T10:00:00Z',
                    days: 7,
                    before: { ailments: [] },
                    after: { ailmentIds: [] },
                    summary,
                },
            },
        });

        expect(screen.getByText(/Сварка в таверні/)).toBeTruthy();
        expect(screen.getByText('Вилікувано Ран: 3')).toBeTruthy();
    });

    it('dead skip is shown', () => {
        mount({
            downtime: {
                ailments: [],
                lastPeriod: {
                    id: 'p',
                    at: '2026-11-08T10:00:00Z',
                    days: 7,
                    before: { ailments: [] },
                    after: { ailmentIds: [] },
                    summary: { skipped: 'dead', healed: 0, ailments: [] },
                },
            },
        });

        expect(screen.getByText('Мертвий: період пропущено')).toBeTruthy();
    });

    it('canon edition shows the endeavour limit and adds slots up to three', () => {
        mocks.rules = { edition: { preset: 'canon5e' } };

        mount({ downtime: { ailments: [] } });

        expect(screen.getByText(/0 з 3/)).toBeTruthy();

        const add = screen.getByRole('button', { name: 'Додати заняття' });

        fireEvent.click(add);
        fireEvent.click(add);
        fireEvent.click(add);

        expect(screen.getByText(/3 з 3/)).toBeTruthy();
        expect((add as HTMLButtonElement).disabled).toBe(true);
    });

    it('saving an ailment keeps an endeavour that is not saved yet', async () => {
        mocks.rules = { edition: { preset: 'canon5e' } };
        mount({ isDM: true, downtime: { ailments: [ailment] } });

        fireEvent.click(screen.getByRole('button', { name: 'Додати заняття' }));
        fireEvent.change(screen.getByDisplayValue('Лихоманка'), {
            target: { value: 'Гарячка' },
        });
        await act(async () => {
            fireEvent.click(
                screen.getAllByRole('button', { name: 'Зберегти' })[1]
            );
        });

        expect(mocks.save).toHaveBeenCalledExactlyOnceWith({
            ailments: [{ ...ailment, label: 'Гарячка' }],
        });
        expect(screen.getByText(/1 з 3/)).toBeTruthy();
        expect(
            screen.getAllByRole('button', { name: 'Зберегти' })
        ).toHaveLength(1);
    });

    it('clearing the endeavour keeps an ailment that is not saved yet', async () => {
        mount({
            isDM: true,
            downtime: {
                endeavour: { kind: 'rest', params: {} },
                ailments: [ailment],
            },
        });

        fireEvent.change(screen.getByDisplayValue('Лихоманка'), {
            target: { value: 'Гарячка' },
        });
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Зняти' }));
        });

        expect(mocks.save).toHaveBeenCalledExactlyOnceWith({ endeavour: null });
        expect(screen.getByDisplayValue('Гарячка')).toBeTruthy();
    });

    it('an ailment that is not saved yet outlives a change of tab', () => {
        const page = (shown: boolean) =>
            show(
                <KeptDraftsProvider>
                    {shown &&
                        tab({ isDM: true, downtime: { ailments: [ailment] } })}
                </KeptDraftsProvider>
            );

        const { rerender } = render(page(true));

        fireEvent.change(screen.getByDisplayValue('Лихоманка'), {
            target: { value: 'Гарячка' },
        });
        rerender(page(false));
        rerender(page(true));

        expect(screen.getByDisplayValue('Гарячка')).toBeTruthy();
    });

    it('an ailment typed while the save is on its way stays', async () => {
        let finish = (_ok: boolean) => {};

        mocks.save.mockImplementationOnce(
            () => new Promise<boolean>((resolve) => (finish = resolve))
        );
        mount({ isDM: true, downtime: { ailments: [ailment] } });

        const retype = (from: string, value: string) =>
            fireEvent.change(screen.getByDisplayValue(from), {
                target: { value },
            });

        retype('Лихоманка', 'first');
        fireEvent.click(
            screen.getAllByRole('button', { name: 'Зберегти' }).at(-1)!
        );
        retype('first', 'first and more');
        await act(async () => finish(true));

        expect(screen.getByDisplayValue('first and more')).toBeTruthy();
    });
});
