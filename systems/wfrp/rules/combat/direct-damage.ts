import {
    applyDamageConsequences,
    dropBreakOnDamage,
    findParticipant,
    isActive,
    replaceParticipant,
    type Ruleset,
} from '@/lib/utils/battle/kit';
import type { Rng } from '@/lib/utils/common/rng';
import type { ApplyDamageConsequences } from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

/** Removes `amount` HP from `before` (no armour or Toughness) and runs the damage consequences; no activity check */
export function loseWounds(
    participants: BattleParticipant[],
    before: BattleParticipant,
    amount: number,
    ctx: {
        rules: Ruleset;
        rng: Rng;
        round: number;
        map?: BattleMapConfig | null;
        location?: string;
        applyDamage?: ApplyDamageConsequences;
        actorId?: string;
        /** `amount` is already what is left after the guardian took its share */
        guardSettled?: boolean;
    }
) {
    const after = dropBreakOnDamage(
        {
            ...before,
            combatStats: {
                ...before.combatStats,
                currentHp: Math.max(0, before.combatStats.currentHp - amount),
            },
        },
        amount
    );

    return (ctx.applyDamage ?? applyDamageConsequences)({
        before,
        after,
        amount,
        actorId: ctx.actorId,
        guardSettled: ctx.guardSettled,
        rules: ctx.rules,
        rng: ctx.rng,
        participants: replaceParticipant(participants, after),
        round: ctx.round,
        location: ctx.location,
        map: ctx.map,
        crit: undefined,
    });
}

/** Wounds that bypass armour and Toughness (a tick, a Swarm): applies them to an active participant by id */
export function inflictWounds(
    participants: BattleParticipant[],
    id: string,
    amount: number,
    ctx: {
        round: number;
        rng: Rng;
        rules: Ruleset;
        applyDamage: ApplyDamageConsequences;
    }
): { participants: BattleParticipant[]; messages: LogLine[]; name?: string } {
    const before = findParticipant(participants, id);

    if (!before || !isActive(before) || amount <= 0)
        return { participants, messages: [] };

    const r = loseWounds(participants, before, amount, ctx);

    return {
        participants: r.participants,
        messages: r.messages,
        name: before.basicInfo.name,
    };
}
