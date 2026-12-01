import { findParticipant, replaceParticipant } from './participants';

import { textRef } from '@/lib/i18n/text-ref';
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

/** Strips effects that end when the source's side damages the carrier */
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

    if (!removed.length) return { participants: ps, messages: [] };

    return {
        participants: replaceParticipant(ps, participant),
        messages: removed.map((e) =>
            textRef('battleLog.effects.endedByDamage', {
                name: carrier.basicInfo.name,
                effect: effectName(e),
            })
        ),
    };
}
