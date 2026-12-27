import { canAttackFromPool } from '@/lib/utils/battle/attack/attacks-left';
import { canPay } from '@/lib/utils/battle/economy/access';
import { ATTACK_COST } from '@/lib/utils/battle/economy/costs';
import { canCastBonusSpell } from '@/lib/utils/battle/view';
import { dockBudgets } from '@/lib/utils/battle/view/dock/dock-status';
import {
    tileCosts,
    type TileScene,
    type TurnSpell,
} from '@/lib/utils/battle/view/dock/tile-economy';
import { MAIN_BUDGET } from '@/lib/utils/rules/action-budgets/ids';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

export const hasAction = (p: BattleParticipant, rules: Ruleset) =>
    canPay(p, { kind: 'main' }, rules);

/** Undefined when the turn is the system's own */
export const mainLeftOf = (p: BattleParticipant, rules: Ruleset) =>
    dockBudgets(p, rules)?.find((b) => b.id === MAIN_BUDGET)?.left;

/** What the participant can still pay for */
export function turnStatus(
    p: BattleParticipant,
    scene: TileScene & { bonusSpells: TurnSpell[] }
) {
    const { rules, bonusSpells } = scene;

    return {
        actionUsed: !hasAction(p, rules),
        attackUsed: !canPay(p, ATTACK_COST, rules),
        attackLeft: canAttackFromPool(p),
        bonusAvailable: canPay(p, { kind: 'minor' }, rules),
        bonusSpellReady: canCastBonusSpell(p, bonusSpells, rules),
        tiles: tileCosts(p, scene),
    };
}
