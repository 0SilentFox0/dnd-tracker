import type { ActionBudgetsRules } from '@/lib/utils/rules/action-budgets/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';

export type ActionRules = Pick<
    ActionBudgetsRules,
    'budgets' | 'costs' | 'limits' | 'recorded' | 'extraAttacks'
> & { moveRest?: 'keep' | 'lose' };

const ofBase = new WeakMap<object, ActionRules>();

/** Null: the turn is the system's own. The same input gives the same object, so callers may cache by it */
export function actionRulesOf(
    rules: Pick<Ruleset, 'system'> & Partial<Pick<Ruleset, 'actionBudgets'>>
): ActionRules | null {
    const combat = ruleSystemOf(rules).combat;

    const own = rules.actionBudgets;

    if (combat.actionUses && own?.mode === 'own') return own;

    const base = combat.actionRules;

    if (!base) return null;

    let hit = ofBase.get(base);

    if (!hit) {
        hit = { ...base, recorded: 'keep', extraAttacks: 'each' };
        ofBase.set(base, hit);
    }

    return hit;
}
