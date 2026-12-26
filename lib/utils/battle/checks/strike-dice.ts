import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { counterWeapon } from '@/lib/utils/battle/attack/counter-weapon';
import { effectiveAttack } from '@/lib/utils/battle/attack/effective-attack';
import { damageDiceSlots } from '@/lib/utils/battle/damage/attack-parts';
import { forcedFor } from '@/lib/utils/battle/flows/attack/forced-for';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type { PendingStrike } from '@/types/battle/checks';
import type { BattleMapConfig } from '@/types/battle/grid';

export interface StrikeDice {
    die: number;
    /** Advantage or disadvantage: a second attack die is thrown */
    second: boolean;
    damage: number[];
}

/** The dice a person throws for a waiting strike; null where only the server can roll it */
export function strikeDiceOf(
    order: BattleParticipant[],
    strike: PendingStrike,
    ctx: { rules: Ruleset; round: number; map?: BattleMapConfig | null }
): StrikeDice | null {
    const { combat } = ruleSystemOf(ctx.rules);

    const owner = findParticipant(order, strike.ownerId);

    const target = findParticipant(order, strike.targetId);

    if (combat.judge === 'server' || !owner || !target) return null;

    const weapon = counterWeapon({
        participants: order,
        attackerId: strike.targetId,
        defenderId: strike.ownerId,
        attack: { type: strike.attackKind },
    });

    if (!weapon) return null;

    const attack = effectiveAttack(owner, weapon.attack);

    const mode = forcedFor(owner, target, attack, { ...ctx, order })?.mode;

    return {
        die: combat.dice,
        second: !!mode && mode !== 'normal',
        damage: damageDiceSlots(owner, attack, ctx.rules),
    };
}
