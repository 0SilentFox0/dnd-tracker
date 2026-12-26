import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    findParticipant,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { effectName } from '@/lib/utils/battle/common/terms';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import type { AbilityEvent } from '@/types/abilities';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

function endsBy(
    e: ActiveEffect,
    actorId: string,
    ps: BattleParticipant[]
): boolean {
    if (!e.breakOnDamage || e.breakOnDamageFrom !== 'sourceSide') return false;

    if (!e.source) return true;

    const sourceP = findParticipant(ps, e.source.participantId);

    if (!sourceP || actorId === e.source.participantId) return true;

    const actor = findParticipant(ps, actorId);

    return !!actor && actor.basicInfo.side === sourceP.basicInfo.side;
}

const isIndifference = (e: ActiveEffect) =>
    e.effects.some((m) => m.type === 'indifferent');

/** Strips effects that end when the source's side damages the carrier; an `indifferent` ally ends too (sight of the harm is not checked) */
export function applyEventEnds(
    ps: BattleParticipant[],
    event: AbilityEvent
): { participants: BattleParticipant[]; messages: LogLine[] } {
    if (
        event.type !== 'damageTaken' ||
        event.actorId === null ||
        event.amount <= 0
    )
        return { participants: ps, messages: [] };

    const { actorId } = event;

    const carrier = findParticipant(ps, event.targetId);

    if (!carrier) return { participants: ps, messages: [] };

    const { participant, removed } = removeEffects(carrier, (e) =>
        endsBy(e, actorId, ps)
    );

    let next = removed.length ? replaceParticipant(ps, participant) : ps;

    const messages = removed.map((e) =>
        textRef('abilityText.log.endedByDamage', {
            name: carrier.basicInfo.name,
            effect: effectName(e),
        })
    );

    for (const witness of ps) {
        if (
            witness.basicInfo.id === carrier.basicInfo.id ||
            witness.basicInfo.side !== carrier.basicInfo.side
        )
            continue;

        const calmed = removeEffects(witness, isIndifference);

        if (!calmed.removed.length) continue;

        next = replaceParticipant(next, calmed.participant);
        messages.push(
            ...calmed.removed.map((e) =>
                textRef('abilityText.log.endedByDamage', {
                    name: witness.basicInfo.name,
                    effect: effectName(e),
                })
            )
        );
    }

    return { participants: next, messages };
}
