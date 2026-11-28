// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/hud/fonts', () => ({
    hudFontClassName: '',
    HUD_SURFACE: 'hud-surface',
}));

const hooks = vi.hoisted(() => ({
    plan: null as unknown,
    pending: [] as { id: string; triggerId: string }[],
    mutate: vi.fn(),
}));

vi.mock('@/lib/hooks/battles/plan/useBattlePlan', () => ({
    useBattlePlan: () => ({
        plan: hooks.plan,
        pending: hooks.pending,
        resolve: { mutate: hooks.mutate, isPending: false },
    }),
}));

vi.mock('@/lib/hooks/battles/plan/usePlanRoster', () => ({
    usePlanRoster: () => ({ nameOf: () => '' }),
}));

vi.mock('@/lib/hooks/battles', async () => {
    const queue = await import('@/lib/hooks/battles/plan/usePlanPendingQueue');

    return { usePlanPendingQueue: queue.usePlanPendingQueue };
});

import { PlanPendingCard } from '../PlanPendingCard';

import { reopenPlanItems } from '@/lib/hooks/battles/plan/planPostponed';
import { newPlanTrigger } from '@/lib/hooks/battles/plan/usePlanDraft';
import { render } from '@/lib/i18n/test/render-uk';

vi.unmock('next-intl');

const trigger = (id: string, label: string) => ({
    ...newPlanTrigger('roundStart'),
    id,
    label,
    actions: [
        { type: 'message' as const, text: 'A', audience: 'dm' as const },
        { type: 'message' as const, text: 'B', audience: 'dm' as const },
        { type: 'message' as const, text: 'C', audience: 'dm' as const },
    ],
});

const mount = () =>
    render(<PlanPendingCard campaignId="c1" battleId="b1" />);

beforeEach(() => {
    reopenPlanItems('b1');
    hooks.plan = {
        triggers: [trigger('t1', 'Перший'), trigger('t2', 'Другий')],
        state: { fired: {}, pending: [] },
    };
    hooks.pending = [{ id: 'p1', triggerId: 't1' }];
    hooks.mutate.mockClear();
});

afterEach(cleanup);

describe('PlanPendingCard', () => {
    it('shows the trigger name and every action checked', () => {
        mount();

        expect(screen.getByText('Перший')).toBeTruthy();

        const boxes = screen.getAllByRole('checkbox');

        expect(boxes).toHaveLength(3);
        expect(boxes.every((b) => b.getAttribute('data-state') === 'checked')).toBe(
            true
        );
    });

    it('applies all actions when none is unchecked', () => {
        mount();

        fireEvent.click(screen.getByRole('button', { name: 'Застосувати' }));

        expect(hooks.mutate).toHaveBeenCalledWith({ itemId: 'p1', apply: 'all' });
    });

    it('applies only the checked actions', () => {
        mount();

        fireEvent.click(screen.getAllByRole('checkbox')[1]);
        fireEvent.click(screen.getByRole('button', { name: 'Застосувати' }));

        expect(hooks.mutate).toHaveBeenCalledWith({
            itemId: 'p1',
            apply: [0, 2],
        });
    });

    it('skips with none', () => {
        mount();

        fireEvent.click(screen.getByRole('button', { name: 'Пропустити' }));

        expect(hooks.mutate).toHaveBeenCalledWith({ itemId: 'p1', apply: 'none' });
    });

    it('hides on "later" without resolving', () => {
        mount();

        fireEvent.click(screen.getByRole('button', { name: 'Пізніше' }));

        expect(screen.queryByTestId('plan-pending-card')).toBeNull();
        expect(hooks.mutate).not.toHaveBeenCalled();
    });

    it('shows the first of two, then the second once the first is gone', () => {
        hooks.pending = [
            { id: 'p1', triggerId: 't1' },
            { id: 'p2', triggerId: 't2' },
        ];

        const { rerender } = mount();

        expect(screen.getByText('Перший')).toBeTruthy();
        expect(screen.queryByText('Другий')).toBeNull();

        hooks.pending = [{ id: 'p2', triggerId: 't2' }];
        rerender(<PlanPendingCard campaignId="c1" battleId="b1" />);

        expect(screen.getByText('Другий')).toBeTruthy();
    });
});
