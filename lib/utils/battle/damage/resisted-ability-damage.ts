import {
    findParticipant,
    isActive,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import type { Downed } from '@/lib/utils/abilities/engine/core/types';
import { applyRawDamage } from '@/lib/utils/abilities/engine/effects/hp';
import { applyDamageConsequences } from '@/lib/utils/battle/damage/consequences';
import { damageEvents } from '@/lib/utils/battle/damage/damage-events';
import { mitigateBySystem } from '@/lib/utils/battle/damage/system-mitigate';
import { applyResistance } from '@/lib/utils/battle/resistance';
import { markPerTurnSpent } from '@/lib/utils/battle/resistance/reductions';
import { rngOf } from '@/lib/utils/common/rng';
import type { Ruleset } from '@/lib/utils/rules';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

export interface ResistedHit {
    targetId: string;
    amount: number;
}

export interface ResistedHitsResult {
    participants: BattleParticipant[];
    results: { targetId: string; dealt: number }[];
    downed: Downed[];
    messages: LogLine[];
    /** Not fired yet: the maneuvers run inside an ability and cannot reach the engine */
    events: AbilityEvent[];
}

export interface ResistedDamageOptions {
    rules: Ruleset;
    round: number;
    map: BattleMapConfig | null | undefined;
    rng?: () => number;
    actorId?: string;
}

export function dealResistedDamage(
    ps: BattleParticipant[],
    targetId: string,
    amount: number,
    damageType: string,
    opts: ResistedDamageOptions
): {
    participants: BattleParticipant[];
    dealt: number;
    downed: boolean;
    messages: LogLine[];
    events: AbilityEvent[];
} | null {
    const target = findParticipant(ps, targetId);

    if (!target) return null;

    const { finalDamage: resisted, perTurnSpent } = applyResistance(
        target,
        amount,
        damageType,
        {
            rules: opts.rules,
            rng: opts.rng,
            attacker: opts.actorId
                ? findParticipant(ps, opts.actorId)
                : undefined,
        }
    );

    const finalDamage = mitigateBySystem({
        target,
        amount: resisted,
        damageType,
        source: 'ability',
        attacker: opts.actorId ? findParticipant(ps, opts.actorId) : undefined,
        rules: opts.rules,
        rng: rngOf(opts),
    }).amount;

    const spentTarget = perTurnSpent ? markPerTurnSpent(target) : target;

    const hurt =
        finalDamage > 0
            ? applyRawDamage(spentTarget, finalDamage)
            : spentTarget;

    const after = replaceParticipant(ps, hurt);

    const c = applyDamageConsequences({
        before: target,
        after: hurt,
        amount: finalDamage,
        damageType,
        rules: opts.rules,
        rng: rngOf(opts),
        participants: after,
        round: opts.round,
        map: opts.map,
        crit: undefined,
    });

    return {
        participants: c.participants,
        dealt: finalDamage,
        downed: isActive(target) && !isActive(c.participant),
        messages: c.messages,
        events: damageEvents(
            { before: target, after: hurt },
            {
                actorId: opts.actorId ?? null,
                damageType,
            }
        ),
    };
}

export function dealResistedHits(
    ps: BattleParticipant[],
    hits: ResistedHit[],
    opts: { actorId: string; damageType: string } & ResistedDamageOptions
): ResistedHitsResult {
    return hits.reduce<ResistedHitsResult>(
        (acc, { targetId, amount }) => {
            const r = dealResistedDamage(
                acc.participants,
                targetId,
                amount,
                opts.damageType,
                opts
            );

            if (!r) return acc;

            return {
                participants: r.participants,
                results: [...acc.results, { targetId, dealt: r.dealt }],
                downed: r.downed
                    ? [
                          ...acc.downed,
                          { victimId: targetId, actorId: opts.actorId },
                      ]
                    : acc.downed,
                messages: [...acc.messages, ...r.messages],
                events: [...acc.events, ...r.events],
            };
        },
        { participants: ps, results: [], downed: [], messages: [], events: [] }
    );
}
