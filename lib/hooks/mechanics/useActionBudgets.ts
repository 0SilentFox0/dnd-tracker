'use client';

import { useQuery } from '@tanstack/react-query';

import { getActionFacts } from '@/lib/api/rules';
import { campaignKeys } from '@/lib/hooks/campaigns/keys';
import type { RulesFormState } from '@/lib/hooks/rules-form';
import { attacksOf } from '@/lib/utils/battle/balance/attacks-per-turn';
import type { ActionUse } from '@/lib/utils/battle/economy/types';
import { actionBudgetConflicts } from '@/lib/utils/rules/action-budgets/conflicts';
import { budgetRow } from '@/lib/utils/rules/action-budgets/defaults';
import {
    type ActionBudgetsRules,
    MAIN_BUDGET,
    MAX_BUDGETS,
    withoutUnknownBudgets,
} from '@/lib/utils/rules/action-budgets/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { isInstalled } from '@/lib/utils/rules/systems/lookup';
import type { ActionFacts } from '@/types/campaign/campaigns';

type Budget = ActionBudgetsRules['budgets'][number];

type Cost = NonNullable<ActionBudgetsRules['costs'][ActionUse]>;

const NO_FACTS: ActionFacts = {
    multiattack: false,
    bonusContent: false,
    extraActions: false,
};

function newBudget(budgets: Budget[]): Budget {
    let n = budgets.length + 1;

    while (budgets.some((b) => b.id === `budget${n}`)) n++;

    return budgetRow(`budget${n}`, budgets.length, 1);
}

export function useActionBudgets(form: RulesFormState) {
    const { campaignId, data } = form;

    const facts = useQuery({
        queryKey: campaignKeys.actionFacts(campaignId),
        queryFn: () => getActionFacts(campaignId),
    }).data;

    const section = data.actionBudgets;

    // a base just picked in the draft may still be on its way
    const combat = isInstalled(data.system)
        ? ruleSystemOf(data).combat
        : undefined;

    const set = (patch: Partial<ActionBudgetsRules>) =>
        form.set(
            'actionBudgets',
            withoutUnknownBudgets({
                ...section,
                ...patch,
            }) as ActionBudgetsRules
        );

    const uses = combat?.actionUses ?? [];

    return {
        section,
        uses,
        /** The base's own turn cannot be changed */
        readOnly: !!combat && !combat.actionUses,
        conflicts: actionBudgetConflicts(data, facts ?? NO_FACTS),
        pace: {
            attacks: attacksOf(section),
            scalesEnemies: data.encounters.balance === 'fair',
        },
        set,
        budgets: {
            canAdd: section.budgets.length < MAX_BUDGETS,
            add: () =>
                set({
                    budgets: [...section.budgets, newBudget(section.budgets)],
                }),
            update: (id: string, patch: Partial<Budget>) =>
                set({
                    budgets: section.budgets.map((b) =>
                        b.id === id ? { ...b, ...patch } : b
                    ),
                }),
            remove: (id: string) => {
                if (id !== MAIN_BUDGET)
                    set({
                        budgets: section.budgets.filter((b) => b.id !== id),
                    });
            },
        },
        /** No row: the base's own price */
        setCost: (use: ActionUse, cost: Cost | null) => {
            const costs = { ...section.costs };

            if (cost) costs[use] = cost;
            else delete costs[use];

            set({ costs });
        },
        limits: {
            add: (use: ActionUse) =>
                set({ limits: [...section.limits, { use, perTurn: 1 }] }),
            update: (use: ActionUse, perTurn: number) =>
                set({
                    limits: section.limits.map((l) =>
                        l.use === use ? { use, perTurn } : l
                    ),
                }),
            remove: (use: ActionUse) =>
                set({ limits: section.limits.filter((l) => l.use !== use) }),
        },
    };
}

export type ActionBudgetsState = ReturnType<typeof useActionBudgets>;
