import { budgetsLeft, canPay } from '@/lib/utils/battle/economy/access';
import {
    movePriced,
    reachableMovement,
} from '@/lib/utils/battle/economy/move';
import { actionRulesOf } from '@/lib/utils/battle/economy/rules';
import { movementBudget } from '@/lib/utils/battle/grid/movement/movement-budget';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

export const reactionAvailable = (p: BattleParticipant, rules: Ruleset) =>
    canPay(p, { kind: 'reaction' }, rules);

export interface DockBudget {
    id: string;
    /** Empty: the built-in word of the budget */
    name: string;
    color: string;
    left: number;
    max: number;
}

/** Undefined when the turn is the system's own: the dock keeps its cells */
export function dockBudgets(
    p: BattleParticipant,
    rules: Ruleset
): DockBudget[] | undefined {
    const section = actionRulesOf(rules);

    if (!section) return undefined;

    return budgetsLeft(p, rules).flatMap((unit) => {
        const row = section.budgets.find((b) => b.id === unit.id);

        return row && unit.max > 0
            ? [{ ...unit, name: row.name, color: row.color }]
            : [];
    });
}

export const movementOf = (p: BattleParticipant, rules: Ruleset) => {
    const used = p.battleData.movementUsed ?? 0;

    // moves not bought yet count too, or the dock would show nothing at turn start
    const max = movePriced(rules)
        ? used + reachableMovement(p, rules)
        : movementBudget(p, rules);

    if (!max) return undefined;

    return { used, max };
};

export const showDock = (hero: BattleParticipant | null, readOnly: boolean) =>
    !!hero && !readOnly;
