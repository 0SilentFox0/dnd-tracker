import { takeDots } from './take-dots';

import { CombatStatus } from '@/lib/constants/battle';
import {
    findParticipant,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import type { AbilityRunContext } from '@/lib/utils/abilities/engine/core/types';
import { emitAndSettle } from '@/lib/utils/battle/common/emit-events';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export type DotTickWhen =
    | { tick: 'turnEnd' }
    | { tick: 'failedSave'; anchorId: string }
    | { tick: 'sourceTurnStart'; sourceId: string };

const picks =
    (when: DotTickWhen) =>
    (e: ActiveEffect): boolean =>
        e.dotDamage?.tick === when.tick &&
        (when.tick === 'turnEnd' ||
            (when.tick === 'sourceTurnStart'
                ? e.source?.participantId === when.sourceId
                : e.linkedTo === when.anchorId));

/** Deals the holder's `turnEnd` dots, or the `failedSave` dots linked to the state whose save just failed. */
export function tickDots(
    order: BattleParticipant[],
    id: string,
    when: DotTickWhen,
    ctx: AbilityRunContext
): { participants: BattleParticipant[]; messages: LogLine[] } {
    const holder = findParticipant(order, id);

    const pick = picks(when);

    if (
        !holder ||
        holder.combatStats.status === CombatStatus.DEAD ||
        !holder.battleData.activeEffects.some(pick)
    )
        return { participants: order, messages: [] };

    const taken = takeDots(holder, order, { ...ctx, map: ctx.map }, pick);

    let participants = replaceParticipant(
        taken.participants,
        taken.participant
    );

    const messages = [...taken.messages];

    for (const event of taken.events) {
        const fired = emitAndSettle(participants, event, ctx);

        if (!fired) continue;

        participants = fired.participants;
        messages.push(...fired.messages);
    }

    return { participants, messages };
}

/** Deals the `sourceTurnStart` dots that `sourceId` applied, on every holder, as that creature's turn begins. */
export function tickSourceDots(
    order: BattleParticipant[],
    sourceId: string,
    ctx: AbilityRunContext
): { participants: BattleParticipant[]; messages: LogLine[] } {
    let participants = order;

    const messages: LogLine[] = [];

    for (const holder of order) {
        if (
            holder.basicInfo.id === sourceId ||
            !holder.battleData.activeEffects.some(
                (e) =>
                    e.dotDamage?.tick === 'sourceTurnStart' &&
                    e.source?.participantId === sourceId
            )
        )
            continue;

        const ticked = tickDots(
            participants,
            holder.basicInfo.id,
            { tick: 'sourceTurnStart', sourceId },
            ctx
        );

        participants = ticked.participants;
        messages.push(...ticked.messages);
    }

    return { participants, messages };
}
