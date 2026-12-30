import { matchingEffects } from './effect-match';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';
import {
    findParticipant,
    updateParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { saveResolvedEvent } from '@/lib/utils/abilities/engine/core/run/event-builders';
import { applyRollUses } from '@/lib/utils/abilities/engine/core/run/usage';
import { each } from '@/lib/utils/abilities/registry/effects/each';
import { failedCureSaves } from '@/lib/utils/abilities/registry/effects/state/cure-save';
import type {
    EffectApplyInput,
    EffectApplyResult,
} from '@/lib/utils/abilities/registry/effects/types';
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

    const notes: LogLine[] = [];

    const result = each(
        input,
        (p) => {
            const found = matchingEffects(p, effect.match, ability);

            const gate = failedCureSaves(p, input, (e) => found.includes(e));

            notes.push(...gate.messages);

            const ids = new Set(
                found.filter((e) => !gate.kept.has(e.id)).map((e) => e.id)
            );

            if (!ids.size) return null;

            return removeEffects(p, (e) => ids.has(e.id)).participant;
        },
        (names) =>
            textRef('abilityText.log.effectEnded', {
                ability: abilityLabel(ability),
                target: names,
            })
    );

    return notes.length
        ? { ...result, messages: [...result.messages, ...notes] }
        : result;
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
                    degree: r.degree,
                })
            );
        }
    }

    return { participants: ps, messages, ...(events.length && { events }) };
}
