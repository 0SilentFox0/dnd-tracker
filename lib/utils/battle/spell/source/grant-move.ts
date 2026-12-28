import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    payMove,
    reachableMovement,
} from '@/lib/utils/battle/economy/move';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleParticipant, SpellGrant } from '@/types/battle';

const cellsOf = (feet: number, rules: Ruleset) =>
    Math.ceil(feet / cellFeetOf(rules));

/** A movement-cost grant fires once per round and only while the caster still has the feet to pay */
export function grantMoveBlock(
    caster: BattleParticipant,
    grant: SpellGrant | undefined,
    round: number,
    rules: Ruleset
): string | null {
    if (!grant?.moveFeet) return null;

    if (caster.battleData.abilityUsage?.[grant.key ?? '']?.lastRound === round)
        return API_ERRORS.GRANT_MOVE_SPENT;

    return reachableMovement(caster, rules) < cellsOf(grant.moveFeet, rules)
        ? API_ERRORS.GRANT_MOVE_SHORT
        : null;
}

export function spendGrantMove(
    p: BattleParticipant,
    grant: SpellGrant | undefined,
    round: number,
    rules: Ruleset
): BattleParticipant {
    if (!grant?.moveFeet) return p;

    const used = p.battleData.abilityUsage?.[grant.key ?? ''];

    const moved = {
        ...p,
        battleData: {
            ...p.battleData,
            movementUsed:
                (p.battleData.movementUsed ?? 0) +
                cellsOf(grant.moveFeet, rules),
            abilityUsage: {
                ...p.battleData.abilityUsage,
                [grant.key ?? '']: {
                    battle: (used?.battle ?? 0) + 1,
                    round: (used?.round ?? 0) + 1,
                    turn: (used?.turn ?? 0) + 1,
                    lastRound: round,
                },
            },
        },
    };

    return payMove(moved, rules);
}
