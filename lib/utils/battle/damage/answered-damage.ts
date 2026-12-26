import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import { emitAndSettle } from '@/lib/utils/battle/common/emit-events';
import {
    applyDamageConsequences,
    type DamageConsequencesInput,
    type DamageConsequencesResult,
} from '@/lib/utils/battle/damage/consequences';
import { damageEvents } from '@/lib/utils/battle/damage/damage-events';

let answering = false;

/** `applyDamageConsequences` for a caller with no event pipeline of its own; an answer never answers itself */
export function applyAnsweredDamage(
    input: DamageConsequencesInput
): DamageConsequencesResult {
    const result = applyDamageConsequences(input);

    if (answering) return result;

    answering = true;

    try {
        let { participants } = result;

        const messages = [...result.messages];

        const events = damageEvents(input, result, {
            actorId: input.actorId ?? null,
            damageType: input.damageType,
        });

        for (const event of events) {
            const r = emitAndSettle(participants, event, {
                round: input.round ?? 0,
                rng: input.rng,
                rules: input.rules,
                map: input.map,
            });

            if (!r) continue;

            participants = r.participants;
            messages.push(...r.messages);
        }

        const id = input.before.basicInfo.id;

        return {
            ...result,
            participant:
                findParticipant(participants, id) ?? result.participant,
            participants,
            messages,
        };
    } finally {
        answering = false;
    }
}
