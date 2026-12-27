import { canPay } from '@/lib/utils/battle/economy/access';
import { movementBudget } from '@/lib/utils/battle/grid/movement/movement-budget';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

export const reactionAvailable = (p: BattleParticipant, rules: Ruleset) =>
    canPay(p, { kind: 'reaction' }, rules);

export const movementOf = (p: BattleParticipant, rules: Ruleset) => {
    const max = movementBudget(p, rules);

    if (!max) return undefined;

    return { used: p.battleData.movementUsed ?? 0, max };
};

export const showDock = (hero: BattleParticipant | null, readOnly: boolean) =>
    !!hero && !readOnly;
