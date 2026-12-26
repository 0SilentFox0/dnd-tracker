import { applyDOTEffects } from './effects';

import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import { applyDamageToTarget } from '@/lib/utils/battle/attack/process/damage';
import {
    damageTakenEvent,
    hpPool,
} from '@/lib/utils/battle/common/emit-events';
import { applyDamageConsequences } from '@/lib/utils/battle/damage/consequences';
import { markGuardedDamage } from '@/lib/utils/battle/damage/regen-guard';
import { markPerTurnSpent } from '@/lib/utils/battle/resistance/reductions';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { AbilityEvent } from '@/types/abilities';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

interface DotsTaken {
    participant: BattleParticipant;
    participants: BattleParticipant[];
    messages: LogLine[];
    /** Not fired yet: the caller knows when its step may answer the damage */
    event: AbilityEvent | null;
}

/** All dots of one tick are one blow: temporary HP first, then the consequences of any other damage */
export function takeDots(
    bearer: BattleParticipant,
    participants: BattleParticipant[],
    {
        rng,
        rules,
        round,
        map,
    }: {
        rng: Rng;
        rules: Ruleset;
        round: number;
        map: BattleMapConfig | null | undefined;
    },
    pick?: (e: ActiveEffect) => boolean
): DotsTaken {
    const dot = applyDOTEffects(bearer, { rules, rng, participants }, pick);

    const before = dot.perTurnSpent ? markPerTurnSpent(bearer) : bearer;

    const [damageType, ...others] = dot.damageTypes;

    const after = others.reduce(
        markGuardedDamage,
        applyDamageToTarget(before, dot.damage, rules)
    );

    const lost = hpPool(before) - hpPool(after);

    const amount = ruleSystemOf(rules).combat.tickCountsLostOnly
        ? lost
        : dot.damage;

    if (amount <= 0)
        return {
            participant: before,
            participants,
            messages: dot.damageMessages,
            event: null,
        };

    const taken = applyDamageConsequences({
        before,
        after,
        amount,
        damageType,
        rules,
        rng,
        participants,
        round,
        map,
        crit: undefined,
    });

    return {
        participant: taken.participant,
        participants: taken.participants,
        messages: [...dot.damageMessages, ...taken.messages],
        event: damageTakenEvent({
            actorId: dot.sourceId,
            targetId: before.basicInfo.id,
            amount: Math.min(lost, taken.taken ?? lost),
            damageType,
            ...(others.length > 0 && { damageTypes: dot.damageTypes }),
        }),
    };
}
