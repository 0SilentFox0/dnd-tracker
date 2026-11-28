// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/hud/fonts', () => ({
    hudFontClassName: '',
    HUD_SURFACE: 'hud-surface',
}));

vi.mock('@/components/ui/select-field', () =>
    import('@/components/ui/__tests__/select-field-mock')
);

import { PlanTriggerForm } from '../PlanTriggerForm';

import { newPlanTrigger } from '@/lib/hooks/battles/plan/usePlanDraft';
import { render } from '@/lib/i18n/test/render-uk';
import type { PlanAction } from '@/types/battle-plan';

vi.unmock('next-intl');

const roster = {
    entries: [],
    reserve: [],
    nameOf: () => '',
    isPrepared: false,
    map: null,
};

function mount(
    trigger = newPlanTrigger('roundStart'),
    issues: string[] = []
) {
    const onChange = vi.fn();

    render(
        <PlanTriggerForm
            trigger={trigger}
            roster={roster}
            campaignId="c1"
            issues={issues}
            onChange={onChange}
        />
    );

    return onChange;
}

afterEach(cleanup);

describe('PlanTriggerForm', () => {
    it('resets the event fields when the event type changes', () => {
        const onChange = mount();

        fireEvent.change(screen.getByLabelText('Подія'), {
            target: { value: 'hpCrossBelow' },
        });

        expect(onChange).toHaveBeenCalledWith({
            when: { type: 'hpCrossBelow', who: 'any', percent: 50 },
        });
    });

    it('clamps hpCrossBelow percent to 1..99', () => {
        const onChange = mount(newPlanTrigger('hpCrossBelow'));

        const input = screen.getByLabelText('Відсоток HP');

        fireEvent.change(input, { target: { value: '150' } });
        expect(onChange.mock.calls.at(-1)?.[0].when.percent).toBe(99);

        fireEvent.change(input, { target: { value: '0' } });
        expect(onChange.mock.calls.at(-1)?.[0].when.percent).toBe(1);
    });

    it('hides add action at the 10 action limit', () => {
        const trigger = newPlanTrigger('roundStart');

        const actions: PlanAction[] = Array.from({ length: 10 }, () => ({
            type: 'message',
            text: 'x',
            audience: 'dm',
        }));

        mount({ ...trigger, actions });

        expect(screen.queryByLabelText('Додати дію')).toBeNull();
    });

    it('offers add action below the limit', () => {
        mount();

        expect(screen.getByLabelText('Додати дію')).toBeTruthy();
    });

    it('highlights an invalid participant reference', () => {
        mount(newPlanTrigger('turnStart'), ['when.participantId']);

        expect(
            screen.getByText(/Посилання на учасника, якого більше немає/)
        ).toBeTruthy();
    });
});
