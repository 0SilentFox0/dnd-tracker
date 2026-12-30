import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { D6POOL_EXTENDED } from '@/lib/__tests__/fixtures/d6pool/extended';
import { paceOf } from '@/lib/utils/battle/balance/pace';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    ACTION_BUDGETS_DEFAULTS,
    budgetRow,
} from '@/lib/utils/rules/action-budgets/defaults';
import { ownFromBase } from '@/lib/utils/rules/action-budgets/own-from-base';
import type { ActionBudgetsRules } from '@/lib/utils/rules/action-budgets/schema';
import { offeredPresetIds } from '@/lib/utils/rules/presets/offered';
import type { Ruleset } from '@/lib/utils/rules/schema';

vi.mock('@/lib/utils/rules/systems/lookup', async (importOriginal) => {
    const original =
        await importOriginal<
            typeof import('@/lib/utils/rules/systems/lookup')
        >();

    return {
        ...original,
        ruleSystemOf: (rules: Parameters<typeof original.ruleSystemOf>[0]) =>
            rules.system.key === 'd6pool'
                ? D6POOL_EXTENDED
                : original.ruleSystemOf(rules),
    };
});

const rulesOf = (
    key: string,
    actionBudgets: ActionBudgetsRules = ACTION_BUDGETS_DEFAULTS
): Ruleset => ({ ...DEFAULT_RULES, system: { key }, actionBudgets });

const perTurn = (n: number): ActionBudgetsRules => ({
    ...ACTION_BUDGETS_DEFAULTS,
    mode: 'own',
    budgets: [budgetRow('main', 0, n)],
});

describe('ownFromBase', () => {
    it('starts an untouched section from the actions of the base', () => {
        const { budgets, costs, limits } = D6POOL_EXTENDED.combat.actionRules!;

        expect(ownFromBase(rulesOf('d6pool'))).toEqual({
            mode: 'own',
            budgets,
            costs,
            limits,
            recorded: 'keep',
            extraAttacks: 'each',
        });
    });

    it('takes the defaults where the base has no actions', () => {
        expect(ownFromBase(rulesOf('dnd5e'))).toEqual({
            ...ACTION_BUDGETS_DEFAULTS,
            mode: 'own',
        });
    });

    it('keeps a changed section', () => {
        expect(ownFromBase(rulesOf('d6pool', perTurn(3)))).toEqual(perTurn(3));
    });
});

describe('three-action presets', () => {
    it('are not offered over the actions of a base', () => {
        expect(offeredPresetIds({ system: { key: 'd6pool' } })).not.toContain(
            'threeActions'
        );
        expect(offeredPresetIds({ system: { key: 'dnd5e' } })).toContain(
            'threeActions'
        );
    });
});

describe('pace of own actions', () => {
    it.each([
        ['d6pool', 2, 1],
        ['d6pool', 4, 2],
        ['d6pool', 1, 0.5],
        ['dnd5e', 3, 3],
    ])('%s with %i actions is %f', (key, n, pace) => {
        expect(paceOf(rulesOf(key, perTurn(n))).heroes).toBe(pace);
    });
});
