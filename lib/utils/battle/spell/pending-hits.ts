import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    findParticipant,
    isActive,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { resolveDowned } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import { applyRawDamage } from '@/lib/utils/abilities/engine/effects/hp';
import { applyDamageConsequences } from '@/lib/utils/battle/damage/consequences';
import { damageEvents } from '@/lib/utils/battle/damage/damage-events';
import { mitigateBySystem } from '@/lib/utils/battle/damage/system-mitigate';
import { applyResistance } from '@/lib/utils/battle/resistance';
import { markPerTurnSpent } from '@/lib/utils/battle/resistance/reductions';
import type { Ruleset } from '@/lib/utils/rules';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, PendingHit } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

interface PendingCtx {
    round: number;
    rng: Rng;
    rules: Ruleset;
    map: BattleMapConfig | null | undefined;
}

/** The damage a due hit deals after the target's resistances and the system's softening */
function pendingDamage(
    hit: PendingHit,
    {
        target,
        caster,
        participants,
        ctx,
    }: {
        target: BattleParticipant;
        caster: BattleParticipant;
        participants: BattleParticipant[];
        ctx: PendingCtx;
    }
) {
    const { finalDamage: resisted, perTurnSpent } = applyResistance(
        target,
        hit.amount,
        hit.damageType,
        {
            participants,
            fromSpell: true,
            school: hit.school,
            rules: ctx.rules,
        }
    );

    const finalDamage = mitigateBySystem({
        target,
        amount: resisted,
        damageType: hit.damageType,
        source: 'pending',
        attacker: caster,
        rules: ctx.rules,
        rng: ctx.rng,
    }).amount;

    return { finalDamage, perTurnSpent };
}

export function resolvePendingHits(
    ps: BattleParticipant[],
    casterId: string,
    ctx: PendingCtx
): {
    participants: BattleParticipant[];
    messages: LogLine[];
    events: AbilityEvent[];
} {
    const events: AbilityEvent[] = [];

    const caster = findParticipant(ps, casterId);

    const hits = caster?.battleData.pendingHits;

    if (!caster || !hits?.length)
        return { participants: ps, messages: [], events };

    const due = hits.filter((h) => h.atRound <= ctx.round);

    if (due.length === 0) return { participants: ps, messages: [], events };

    const rest = hits.filter((h) => h.atRound > ctx.round);

    let next = replaceParticipant(ps, {
        ...caster,
        battleData: {
            ...caster.battleData,
            pendingHits: rest.length > 0 ? rest : undefined,
        },
    });

    const messages: LogLine[] = [];

    for (const hit of due) {
        const target = findParticipant(next, hit.targetId);

        if (!target || !isActive(target) || target.battleData.escaped) {
            messages.push(
                textRef('battleLog.spellFx.pendingMiss', {
                    spell: hit.spellName,
                })
            );

            continue;
        }

        const { finalDamage, perTurnSpent } = pendingDamage(hit, {
            target,
            caster,
            participants: next,
            ctx,
        });

        next = replaceParticipant(
            next,
            applyRawDamage(
                perTurnSpent ? markPerTurnSpent(target) : target,
                finalDamage
            )
        );
        messages.push(
            textRef('battleLog.spellFx.pendingHit', {
                spell: hit.spellName,
                target: target.basicInfo.name,
                damage: finalDamage,
            })
        );

        const hurt = findParticipant(next, hit.targetId) ?? target;

        const c = applyDamageConsequences({
            before: target,
            after: hurt,
            amount: finalDamage,
            damageType: hit.damageType,
            rules: ctx.rules,
            rng: ctx.rng,
            participants: next,
            round: ctx.round,
            map: ctx.map,
            crit: undefined,
        });

        next = c.participants;
        events.push(
            ...damageEvents({ before: target, after: hurt }, {
                actorId: casterId,
                damageType: hit.damageType,
            })
        );
        messages.push(...c.messages);

        const after = findParticipant(next, hit.targetId);

        if (after && !isActive(after)) {
            const d = resolveDowned(
                next,
                { victimId: hit.targetId, actorId: casterId },
                ctx
            );

            next = d.participants;
            messages.push(...d.messages);
        }
    }

    return { participants: next, messages, events };
}
