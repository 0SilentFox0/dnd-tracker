import { canPay } from '@/lib/utils/battle/economy/access';
import {
    movePriced,
    reachableMovement,
} from '@/lib/utils/battle/economy/move';
import { movementBudget } from '@/lib/utils/battle/grid/movement/movement-budget';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

export const reactionAvailable = (p: BattleParticipant, rules: Ruleset) =>
    canPay(p, { kind: 'reaction' }, rules);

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
