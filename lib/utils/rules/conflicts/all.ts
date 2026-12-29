import {
    actionBudgetConflicts,
    type BudgetConflict,
} from '@/lib/utils/rules/action-budgets/conflicts';
import {
    type LayerConflict,
    type MagicConflictFacts,
    magicLayerConflicts,
} from '@/lib/utils/rules/magic-layers/conflicts';
import {
    type MechanicConflict,
    mechanicConflicts,
} from '@/lib/utils/rules/mechanics/mechanic-conflicts';
import {
    type ScaleConflict,
    scaleConflicts,
} from '@/lib/utils/rules/scales/conflicts';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ActionFacts } from '@/types/campaign/campaigns';

export type RuleConflict =
    | { section: 'customMechanics'; conflict: MechanicConflict }
    | { section: 'scales'; conflict: ScaleConflict }
    | { section: 'magicLayers'; conflict: LayerConflict }
    | { section: 'actionBudgets'; conflict: BudgetConflict };

/** Budget conflicts without facts are those the rules show alone; magic ones need their facts */
export function allConflicts(
    rules: Ruleset,
    facts: { magic?: MagicConflictFacts; actions?: ActionFacts }
): RuleConflict[] {
    const actions = facts.actions ?? {
        multiattack: false,
        bonusContent: false,
        extraActions: false,
    };

    return [
        ...mechanicConflicts(rules).map((conflict) => ({
            section: 'customMechanics' as const,
            conflict,
        })),
        ...scaleConflicts(rules).map((conflict) => ({
            section: 'scales' as const,
            conflict,
        })),
        ...(facts.magic ? magicLayerConflicts(rules, facts.magic) : []).map(
            (conflict) => ({ section: 'magicLayers' as const, conflict })
        ),
        ...actionBudgetConflicts(rules, actions).map((conflict) => ({
            section: 'actionBudgets' as const,
            conflict,
        })),
    ];
}
