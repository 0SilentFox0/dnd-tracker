// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/hud/fonts', () => ({
    hudFontClassName: '',
    HUD_SURFACE: 'hud-surface',
}));

vi.mock('@/components/ui/select-field', () =>
    import('@/components/ui/__tests__/select-field-mock')
);

const hooks = vi.hoisted(() => ({
    plan: null as unknown,
    issues: [] as string[],
    mutate: vi.fn(),
}));

vi.mock('@/lib/hooks/battles', async () => {
    const draft = await import('@/lib/hooks/battles/plan/usePlanDraft');

    return {
        usePlanDraft: draft.usePlanDraft,
        newPlanEvent: draft.newPlanEvent,
        useBattlePlan: () => ({
            plan: hooks.plan,
            pending: [],
            save: {
                mutate: hooks.mutate,
                isPending: false,
                error: null,
                issues: hooks.issues,
            },
            resolve: { mutate: vi.fn(), isPending: false },
        }),
        usePlanRoster: () => ({
            entries: [],
            reserve: [],
            nameOf: () => '',
            isPrepared: true,
            map: null,
        }),
    };
});

import { BattlePlanEditor } from '../BattlePlanEditor';

import { newPlanTrigger } from '@/lib/hooks/battles/plan/usePlanDraft';
import { render } from '@/lib/i18n/test/render-uk';

vi.unmock('next-intl');

const planWith = (...triggers: ReturnType<typeof newPlanTrigger>[]) => ({
    triggers,
    state: { fired: {}, pending: [] },
});

const mount = () =>
    render(<BattlePlanEditor campaignId="c1" battleId="b1" />);

beforeEach(() => {
    hooks.plan = planWith();
    hooks.issues = [];
    hooks.mutate.mockClear();
});

afterEach(cleanup);

describe('BattlePlanEditor', () => {
    it('shows the empty state and the add button for an empty plan', () => {
        mount();

        expect(screen.getByText(/Тригерів ще немає/)).toBeTruthy();
        expect(screen.getByRole('button', { name: /Додати тригер/ })).toBeTruthy();
    });

    it('adds a trigger and shows its summary card', () => {
        mount();

        fireEvent.click(screen.getByRole('button', { name: /Додати тригер/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Готово' }));

        expect(screen.getByTestId('plan-trigger').textContent).toContain(
            'Раунд 1, початок'
        );
    });

    it('toggles mode and saves the triggers', () => {
        hooks.plan = planWith(newPlanTrigger('roundStart'));

        mount();

        fireEvent.click(screen.getByRole('switch', { name: 'Режим' }));
        fireEvent.click(screen.getByRole('button', { name: 'Зберегти' }));

        expect(hooks.mutate).toHaveBeenCalledTimes(1);
        expect(hooks.mutate.mock.calls[0][0][0].mode).toBe('auto');
    });

    it('keeps save disabled until something changes', () => {
        hooks.plan = planWith(newPlanTrigger('roundStart'));

        mount();

        expect(
            (screen.getByRole('button', { name: 'Зберегти' }) as HTMLButtonElement)
                .disabled
        ).toBe(true);
    });

    it('highlights a trigger the server rejected', () => {
        hooks.plan = planWith(newPlanTrigger('turnStart'));
        hooks.issues = ['triggers.0.when.participantId'];

        mount();

        expect(
            screen.getAllByText(/Посилання на учасника, якого більше немає/)
                .length
        ).toBeGreaterThan(0);
    });
});
