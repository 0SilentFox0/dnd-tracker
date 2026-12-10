import { findParticipant, isActive } from '@/lib/utils/abilities/engine/core/participants';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import type { BattleParticipant } from '@/types/battle';

type Effect = BattleParticipant['battleData']['activeEffects'][number];

/** Effects that last only while their source stands (a magic rope) end when it is down or gone. */
export function dropSourceDown(
    participants: BattleParticipant[]
): BattleParticipant[] {
    const sourceGone = (e: Effect) => {
        const source =
            e.source && findParticipant(participants, e.source.participantId);

        return !source || !isActive(source);
    };

    const orphaned = (e: Effect) =>
        !!e.endsOn?.includes('sourceDown') && !!e.source && sourceGone(e);

    const affected = (p: BattleParticipant) =>
        p.battleData.activeEffects.some(orphaned);

    if (!participants.some(affected)) return participants;

    return participants.map((p) =>
        affected(p) ? removeEffects(p, orphaned).participant : p
    );
}
