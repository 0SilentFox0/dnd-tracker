import { each } from './each';
import { matchingEffects } from './effect-match';
import type { EffectApplyInput, EffectApplyResult } from './types';

import { textRef } from '@/lib/i18n/text-ref';
import { saveResolvedEvent } from '@/lib/utils/abilities/engine/core/event-builders';
import {
    findParticipant,
    updateParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { applyRollUses } from '@/lib/utils/abilities/engine/core/usage';
import type { Effect } from '@/lib/utils/abilities/schema';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import { savesOf } from '@/lib/utils/battle/saves/access';
import type { AbilityEvent } from '@/types/abilities';
import type { LogLine } from '@/types/text';

type Of<K extends Effect['kind']> = Extract<Effect, { kind: K }>;

export function applyEndEffect(
    input: EffectApplyInput<Of<'endEffect'>>
): EffectApplyResult {
    const { ability, effect } = input;

    return each(
        input,
        (p) => {
            const ids = new Set(
                matchingEffects(p, effect.match, ability).map((e) => e.id)
            );

            if (!ids.size) return null;

            return removeEffects(p, (e) => ids.has(e.id)).participant;
        },
        (names) =>
            textRef('abilityText.log.effectEnded', {
                ability: ability.name,
                target: names,
            })
    );
}

export function applyRepeatSave(
    input: EffectApplyInput<Of<'repeatSave'>>
): EffectApplyResult {
    const { ability, effect, ctx } = input;

    const rollEffectEnds = savesOf(ctx.rules).rollEffectEnds;

    let ps = input.participants;

    const messages: LogLine[] = [];

    const events: AbilityEvent[] = [];

    if (!rollEffectEnds) return { participants: ps, messages };

    for (const id of input.targetIds) {
        const start = findParticipant(ps, id);

        if (!start) continue;

        for (const e of matchingEffects(start, effect.match, ability)) {
            const current = findParticipant(ps, id);

            if (!current || !e.saveEnds) continue;

            const r = rollEffectEnds(
                current,
                e.id,
                ps,
                ctx.rules,
                ctx.rng,
                ctx.round
            );

            if (r.success === null) continue;

            ps = applyRollUses(
                updateParticipant(ps, id, () => r.participant),
                r.uses,
                ctx.round ?? 0
            );
            messages.push(...r.messages);
            events.push(
                saveResolvedEvent({
                    actorId: e.source?.participantId ?? null,
                    targetId: id,
                    ability: e.saveEnds.ability,
                    success: r.success,
                })
            );
        }
    }

    return { participants: ps, messages, ...(events.length && { events }) };
}
