import { describe, expect, it } from 'vitest';

import { actionRulesOf } from '../rules';

import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { ACTION_BUDGET_PRESETS } from '@/lib/utils/rules/action-budgets/presets';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';

const own = ACTION_BUDGET_PRESETS[0].rules;

describe('actionRulesOf', () => {
    it('is null while the campaign plays the system turn', () => {
        expect(actionRulesOf(DEFAULT_RULES)).toBeNull();
        expect(actionRulesOf({ system: { key: 'homm' } })).toBeNull();
    });

    it('is the campaign section, the same object every time', () => {
        for (const key of ['dnd5e', 'homm'])
            expect(
                actionRulesOf({ system: { key }, actionBudgets: own })
            ).toBe(own);
    });

    it('a base without action uses does not listen to the section', () => {
        expect(
            actionRulesOf({ system: { key: 'wfrp' }, actionBudgets: own })
        ).toBeNull();
    });

    it('a base with its own actions gives one object', () => {
        const combat = ruleSystemOf(DEFAULT_RULES).combat;

        const before = combat.actionRules;

        combat.actionRules = {
            budgets: own.budgets,
            costs: own.costs,
            limits: [],
        };

        try {
            const first = actionRulesOf(DEFAULT_RULES);

            expect(first).toEqual({
                ...combat.actionRules,
                recorded: 'keep',
                extraAttacks: 'each',
            });
            expect(actionRulesOf(DEFAULT_RULES)).toBe(first);
        } finally {
            combat.actionRules = before;
        }
    });

    it('every use a d20 form offers is unique, moving marked once', () => {
        const uses = ruleSystemOf(DEFAULT_RULES).combat.actionUses ?? [];

        expect(new Set(uses.map((u) => u.use)).size).toBe(uses.length);
        expect(uses.filter((u) => u.move).map((u) => u.use)).toEqual(['move']);
        expect(uses.map((u) => u.use)).toContain('action:dash');
    });
});
