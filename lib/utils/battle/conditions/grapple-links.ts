import { removeEffects } from './query';

import { textRef } from '@/lib/i18n/text-ref';
import {
    findParticipant,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export const GRAPPLE_KEY_PREFIX = 'core:grapple:';

export const grappleKey = (grapplerId: string) =>
    `${GRAPPLE_KEY_PREFIX}${grapplerId}`;

export function grappledBy(
    ps: BattleParticipant[],
    grapplerId: string
): BattleParticipant[] {
    return ps.filter((p) =>
        p.battleData.activeEffects.some(
            (e) => e.abilityKey === grappleKey(grapplerId)
        )
    );
}

export function releaseGrapples(
    ps: BattleParticipant[],
    grapplerId: string,
    reason: LogLine,
    only?: string
): { participants: BattleParticipant[]; messages: LogLine[] } {
    const grappler = findParticipant(ps, grapplerId);

    let next = ps;

    const messages: LogLine[] = [];

    for (const target of grappledBy(ps, grapplerId)) {
        if (only && target.basicInfo.id !== only) continue;

        const { participant } = removeEffects(
            target,
            (e) => e.abilityKey === grappleKey(grapplerId)
        );

        next = replaceParticipant(next, participant);
        messages.push(
            textRef('battleActions.grapple.release', {
                name:
                    grappler?.basicInfo.name ??
                    textRef('battleActions.grapple.grappler'),
                target: target.basicInfo.name,
                reason: reason
                    ? textRef('battleActions.grapple.releaseReason', { reason })
                    : '',
            })
        );
    }

    return { participants: next, messages };
}

/** Drops every Grappled effect the grappler holds on `target`, including monster-applied ones that carry no core grapple key. */
export const freeFromGrappler = (
    target: BattleParticipant,
    grapplerId: string
): BattleParticipant =>
    removeEffects(
        target,
        (e) =>
            e.source?.participantId === grapplerId &&
            e.effects.some((m) => m.type === 'grappled')
    ).participant;
