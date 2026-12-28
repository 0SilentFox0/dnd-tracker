// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ActionBudgetsSection } from '../sections/ActionBudgetsSection';

import '@/lib/test/install-systems';
import type { RulesFormState } from '@/lib/hooks/campaigns';
import { ACTION_BUDGETS_DEFAULTS } from '@/lib/utils/rules/action-budgets/defaults';
import { ACTION_BUDGET_PRESETS } from '@/lib/utils/rules/action-budgets/presets';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';

vi.mock('@/lib/api/rules', () => ({
    getActionFacts: async () => ({
        multiattack: true,
        bonusContent: false,
        extraActions: false,
    }),
}));

const ns = 'actionBudgets';

const [threeActions] = ACTION_BUDGET_PRESETS;

const formOf = (
    section: Ruleset['actionBudgets'],
    system: Ruleset['system']['key'] = 'dnd5e'
) =>
    ({
        campaignId: 'c',
        data: {
            ...parseRules({ system: { key: system } }),
            actionBudgets: section,
        },
        set: vi.fn(),
    }) as unknown as RulesFormState & { set: ReturnType<typeof vi.fn> };

const show = (form: RulesFormState) =>
    render(
        <QueryClientProvider client={new QueryClient()}>
            <ActionBudgetsSection form={form} />
        </QueryClientProvider>
    );

afterEach(cleanup);

describe('ActionBudgetsSection', () => {
    it('a ready set fills the whole section', () => {
        const form = formOf({ ...ACTION_BUDGETS_DEFAULTS, mode: 'own' });

        show(form);
        fireEvent.click(
            screen.getByRole('button', {
                name: 'rulesBuilder.actionBudgets.presets.threeActions',
            })
        );

        expect(form.set).toHaveBeenCalledWith(
            'actionBudgets',
            threeActions.rules
        );
    });

    it('warns of the content and still lets the change through', async () => {
        const form = formOf(threeActions.rules);

        show(form);

        expect(
            await screen.findByText(`${ns}.conflicts.manySwings`)
        ).toBeTruthy();

        fireEvent.click(
            screen.getByRole('button', { name: `${ns}.budget.add` })
        );

        expect(form.set).toHaveBeenCalled();
    });

    it('removing a pool drops the prices that named it', () => {
        const form = formOf({
            ...threeActions.rules,
            costs: { spell: { budget: 'minor', amount: 1 } },
        });

        show(form);
        fireEvent.click(
            screen.getByRole('button', { name: /budget\.remove/ })
        );

        expect(form.set.mock.calls[0]?.[1]).toMatchObject({ costs: {} });
    });

    it('a base without prices of its own is only shown', () => {
        show(formOf(ACTION_BUDGETS_DEFAULTS, 'wfrp'));

        expect(screen.getByText(`${ns}.readOnly`)).toBeTruthy();
        expect(screen.queryByRole('radio')).toBeNull();
    });
});
