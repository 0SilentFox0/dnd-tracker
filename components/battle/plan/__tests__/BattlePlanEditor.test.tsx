// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

vi.mock(
    '@/components/ui/select-field',
    () => import('@/components/ui/__tests__/select-field-mock')
);

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
}));

const hooks = vi.hoisted(() => ({
    plan: null as unknown,
    issues: [] as string[],
    mutate: vi.fn(),
}));

vi.mock('@/lib/hooks/battles', async () => {
    const draft = await import('@/lib/hooks/battles/plan/usePlanDraft');

    const saving = await import('@/lib/hooks/battles/plan/usePlanSaving');

    return {
        usePlanDraft: draft.usePlanDraft,
        usePlanSaving: saving.usePlanSaving,
        newPlanEvent: draft.newPlanEvent,
        useBattlePlan: () => ({
            plan: hooks.plan,
            pending: [],
            save: {
                send: hooks.mutate,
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

import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { newPlanTrigger } from '@/lib/hooks/battles/plan/usePlanDraft';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

const planWith = (...triggers: ReturnType<typeof newPlanTrigger>[]) => ({
    triggers,
    state: { fired: {}, pending: [] },
});

const mount = () =>
    render(<BattlePlanEditor campaignId="c1" battleId="b1" />, {
        wrapper: ConfirmProvider,
    });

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
        expect(
            screen.getByRole('button', { name: /Додати тригер/ })
        ).toBeTruthy();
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

    it('asks before the page is left with an unsaved trigger', () => {
        mount();

        const leave = () => {
            const event = new Event('beforeunload', { cancelable: true });

            window.dispatchEvent(event);

            return event.defaultPrevented;
        };

        expect(leave()).toBe(false);

        fireEvent.click(screen.getByRole('button', { name: /Додати тригер/ }));

        expect(leave()).toBe(true);
    });

    it('keeps save disabled until something changes', () => {
        hooks.plan = planWith(newPlanTrigger('roundStart'));

        mount();

        expect(
            (
                screen.getByRole('button', {
                    name: 'Зберегти',
                }) as HTMLButtonElement
            ).disabled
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

    it('shows a generic message for a non-ref issue', () => {
        hooks.plan = planWith(newPlanTrigger('roundStart'));
        hooks.issues = ['triggers.0.actions.0.text'];

        mount();

        expect(screen.queryByText(/Посилання на учасника/)).toBeNull();
        expect(
            screen.getAllByText('Виправте підсвічені поля').length
        ).toBeGreaterThan(0);
    });

    it('keeps unsaved edits and offers a reload when the server triggers change', () => {
        const first = { ...newPlanTrigger('roundStart'), id: 't1' };

        hooks.plan = planWith(first);

        const view = mount();

        fireEvent.click(screen.getByRole('switch', { name: 'Режим' }));

        hooks.plan = planWith({ ...first, label: 'server' });

        view.rerender(<BattlePlanEditor campaignId="c1" battleId="b1" />);

        expect(screen.getByText(/План змінився на сервері/)).toBeTruthy();

        fireEvent.click(
            screen.getByRole('button', { name: 'Перезавантажити' })
        );

        expect(screen.queryByText(/План змінився на сервері/)).toBeNull();
    });

    it('does not touch the draft when only plan state changes', () => {
        const first = { ...newPlanTrigger('roundStart'), id: 't1' };

        hooks.plan = planWith(first);

        const view = mount();

        fireEvent.click(screen.getByRole('switch', { name: 'Режим' }));

        hooks.plan = {
            triggers: [first],
            state: { fired: { t1: 1 }, pending: [] },
        };

        view.rerender(<BattlePlanEditor campaignId="c1" battleId="b1" />);

        expect(screen.queryByText(/План змінився на сервері/)).toBeNull();
        expect(screen.getByText('Є незбережені зміни')).toBeTruthy();
    });
});
