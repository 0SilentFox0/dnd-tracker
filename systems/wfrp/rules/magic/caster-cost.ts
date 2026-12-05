import { bonus } from '../characteristics/derive';
import { loseWounds } from '../combat/direct-damage';
import { participantChars } from '../combat/participant';

import type { Ruleset } from '@/lib/utils/battle/kit';
import { textRef } from '@/lib/utils/battle/kit';
import { rollDice } from '@/lib/utils/common/dice';
import type { Rng } from '@/lib/utils/common/rng';
import type { SystemConditionResult } from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';

export interface CasterCost {
    damage: string;
    per: 'item';
}

/** Each removed item costs the caster its roll minus Fellowship bonus, never below zero */
export function casterCostOf(
    cost: CasterCost,
    removed: number,
    caster: BattleParticipant,
    participants: readonly BattleParticipant[],
    rng: Rng
): number {
    const fb = bonus(participantChars(caster, [...participants]), 'fel');

    let total = 0;

    for (let i = 0; i < removed; i++)
        total += Math.max(0, rollDice(cost.damage, rng) - fb);

    return total;
}

/** Wounds the caster for what the spell removed; goes through the damage consequences, no Toughness or armour */
export function applyCasterCost(
    ps: BattleParticipant[],
    casterId: string | undefined,
    cost: CasterCost | undefined,
    removed: number,
    ctx: { rules?: Ruleset; rng?: Rng; round?: number }
): SystemConditionResult {
    const caster = ps.find((p) => p.basicInfo.id === casterId);

    if (!cost || removed <= 0 || !caster || !ctx.rules || !ctx.rng)
        return { participants: ps, messages: [] };

    const amount = casterCostOf(cost, removed, caster, ps, ctx.rng);

    if (amount <= 0) return { participants: ps, messages: [] };

    const r = loseWounds(ps, caster, amount, {
        rules: ctx.rules,
        rng: ctx.rng,
        round: ctx.round,
    });

    return {
        participants: r.participants,
        messages: [
            textRef('battleWfrp.log.casterCost', {
                target: caster.basicInfo.name,
                amount,
            }),
            ...r.messages,
        ],
    };
}
