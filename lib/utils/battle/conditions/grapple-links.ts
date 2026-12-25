import { removeEffects } from './query';

import type { BattleParticipant } from '@/types/battle';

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
