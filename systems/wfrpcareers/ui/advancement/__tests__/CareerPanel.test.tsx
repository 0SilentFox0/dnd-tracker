// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { defaultRulesFor } from '@/lib/utils/rules/section-registry';
import { CareerPanel } from '@/systems/wfrpcareers/ui/advancement/CareerPanel';

enableRealIntl();

const mocks = vi.hoisted(() => ({
    setCareer: vi.fn(),
    advanceCareer: vi.fn(),
    revertCareer: vi.fn(),
    tickTrapping: vi.fn(),
    confirm: vi.fn(),
    rules: { edition: undefined as unknown },
}));

const tier = (name: string, over = {}) => ({
    name,
    characteristics: [],
    skills: [],
    talents: [],
    trappings: [],
    ...over,
});

vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignRules: () => ({
        data: {
            ...defaultRulesFor({ key: 'wfrp' }),
            edition: mocks.rules.edition,
        },
    }),
}));
vi.mock('@/lib/hooks/feats', () => ({
    useFeats: () => ({ data: [{ id: 'f1', name: 'Меткий' }] }),
}));
vi.mock('@/systems/wfrpcareers/hooks', async (orig) => ({
    ...(await orig<object>()),
    useCareers: () => ({
        data: [
            {
                id: 'car',
                name: 'Воїн',
                icon: null,
                class: 'W',
                tiers: [
                    tier('Новобранець'),
                    tier('B', { trappings: ['Щит', 'Кольчуга'] }),
                    tier('C'),
                    tier('D'),
                ],
            },
            { id: 'same', name: 'Same', icon: null, class: 'W', tiers: [] },
            { id: 'other', name: 'Other', icon: null, class: 'R', tiers: [] },
        ],
    }),
    useCareerOps: () => ({
        setCareer: mocks.setCareer,
        advanceCareer: mocks.advanceCareer,
        revertCareer: mocks.revertCareer,
        tickTrapping: mocks.tickTrapping,
        isPending: false,
    }),
}));
vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useConfirm: () => mocks.confirm,
}));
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
            <option value="">—</option>
            {options.map((o) => (
                <option key={o.value} value={o.value}>
                    {o.label}
                </option>
            ))}
        </select>
    ),
}));

const mount = (
    state: Parameters<typeof CareerPanel>[0]['state'],
    isDM: boolean,
    canRevert = false
) =>
    render(
        <CareerPanel
            campaignId="c"
            characterId="ch"
            state={state}
            isDM={isDM}
            canRevert={canRevert}
        />
    );

afterEach(() => {
    mocks.rules.edition = undefined;
    cleanup();
    vi.clearAllMocks();
});

describe('CareerPanel', () => {
    it('without a career the DM sees assign, the player a placeholder', () => {
        mount(undefined, true);

        expect(screen.getByRole('button', { name: 'Призначити' })).toBeTruthy();

        cleanup();
        mount(undefined, false);

        expect(screen.getByText("Кар'єру не призначено.")).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Призначити' })).toBeNull();
    });

    it('shows name, tier, ticks counter and ticked items', () => {
        mount(
            {
                careerId: 'car',
                tier: 1,
                ticks: ['characteristic:ws', 'talent:f1'],
            },
            false
        );

        expect(screen.getByText('Воїн')).toBeTruthy();
        expect(screen.getByText('Рівень 1/4')).toBeTruthy();
        expect(screen.getByText('Позначок 2/10')).toBeTruthy();
        expect(screen.getByText('Меткий')).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Підвищити' })).toBeNull();
    });

    it('names a ticked trapping, also when the career no longer lists it', () => {
        mount(
            {
                careerId: 'car',
                tier: 1,
                ticks: ['trapping:щит', 'trapping:old boots'],
            },
            false
        );

        expect(screen.getByText('Щит')).toBeTruthy();
        expect(screen.getByText('old boots')).toBeTruthy();
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('the DM ticks a trapping of the next level and takes the tick off', () => {
        mount({ careerId: 'car', tier: 1, ticks: ['trapping:щит'] }, true);

        const on = screen.getByRole('button', { name: 'Щит' });

        const off = screen.getByRole('button', { name: 'Кольчуга' });

        expect(on.getAttribute('aria-pressed')).toBe('true');
        expect(off.getAttribute('aria-pressed')).toBe('false');

        fireEvent.click(off);
        fireEvent.click(on);

        expect(mocks.tickTrapping.mock.calls).toEqual([
            ['Кольчуга', true],
            ['Щит', false],
        ]);
    });

    it('the DM takes back the last change, only while it can be taken back', async () => {
        mocks.confirm.mockResolvedValue(true);

        mount({ careerId: 'car', tier: 2, ticks: [] }, true);

        const name = 'Скасувати зміну';

        expect(screen.queryByRole('button', { name })).toBeNull();

        cleanup();
        mount({ careerId: 'car', tier: 2, ticks: [] }, false, true);
        expect(screen.queryByRole('button', { name })).toBeNull();

        cleanup();
        mount({ careerId: 'car', tier: 2, ticks: [] }, true, true);
        fireEvent.click(screen.getByRole('button', { name }));

        await waitFor(() => expect(mocks.revertCareer).toHaveBeenCalled());
    });

    it('advance without enough ticks asks to confirm and then forces', async () => {
        mocks.confirm.mockResolvedValue(true);

        mount({ careerId: 'car', tier: 1, ticks: [] }, true);

        const button = screen.getByRole('button', { name: 'Підвищити' });

        expect(button.className).toContain('min-h-11');

        fireEvent.click(button);

        await waitFor(() =>
            expect(mocks.advanceCareer).toHaveBeenCalledWith(true)
        );
    });

    it('declined confirmation does not advance; enough ticks advance without force', async () => {
        mocks.confirm.mockResolvedValue(false);

        mount({ careerId: 'car', tier: 1, ticks: [] }, true);
        fireEvent.click(screen.getByRole('button', { name: 'Підвищити' }));
        await waitFor(() => expect(mocks.confirm).toHaveBeenCalled());

        expect(mocks.advanceCareer).not.toHaveBeenCalled();

        cleanup();
        mount(
            {
                careerId: 'car',
                tier: 1,
                ticks: Array.from({ length: 10 }, (_, i) => `skill:s${i}`),
            },
            true
        );
        fireEvent.click(screen.getByRole('button', { name: 'Підвищити' }));

        await waitFor(() =>
            expect(mocks.advanceCareer).toHaveBeenCalledWith(false)
        );
        expect(mocks.confirm).toHaveBeenCalledTimes(1);
    });

    it('assigning over an existing career asks to confirm; a first assignment does not', async () => {
        mocks.confirm.mockResolvedValue(false);

        mount({ careerId: 'car', tier: 2, ticks: ['skill:a'] }, true);
        fireEvent.change(screen.getByLabelText("Оберіть кар'єру"), {
            target: { value: 'car' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Призначити' }));

        await waitFor(() =>
            expect(mocks.confirm).toHaveBeenCalledWith(
                expect.objectContaining({
                    description:
                        "Поточна кар'єра на рівні 2, позначок 1. Нова кар'єра почнеться з рівня 1 без позначок.",
                })
            )
        );
        expect(mocks.setCareer).not.toHaveBeenCalled();

        cleanup();
        mount(undefined, true);
        fireEvent.change(screen.getByLabelText("Оберіть кар'єру"), {
            target: { value: 'car' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Призначити' }));

        await waitFor(() =>
            expect(mocks.setCareer).toHaveBeenCalledWith('car')
        );
        expect(mocks.confirm).toHaveBeenCalledTimes(1);
    });

    it.each([
        ['same', '100'],
        ['other', '200'],
    ])(
        'canon5e: the replace confirmation shows the change cost for %s',
        async (id, cost) => {
            mocks.rules.edition = { preset: 'canon5e' };
            mocks.confirm.mockResolvedValue(false);

            mount({ careerId: 'car', tier: 1, ticks: [] }, true);
            fireEvent.change(screen.getByLabelText("Оберіть кар'єру"), {
                target: { value: id },
            });
            fireEvent.click(screen.getByRole('button', { name: 'Призначити' }));

            await waitFor(() =>
                expect(mocks.confirm).toHaveBeenCalledWith(
                    expect.objectContaining({
                        description: expect.stringContaining(
                            `Зміна кар'єри коштує ${cost} XP.`
                        ),
                    })
                )
            );
        }
    );
});
