import { isSuppressedAt } from '@/lib/utils/battle/participant/state';
import type { BattleParticipant } from '@/types/battle';

/** Participants of every side that holds an `indifferent` effect's source: the bearer will not hurt them */
export function indifferentTowardIds(
    p: BattleParticipant,
    ps: readonly BattleParticipant[]
): string[] {
    const sides = new Set(
        p.battleData.activeEffects.flatMap((e) => {
            if (
                !e.source ||
                isSuppressedAt(e) ||
                !e.effects.some((m) => m.type === 'indifferent')
            )
                return [];

            const sourceId = e.source.participantId;

            const source = ps.find((o) => o.basicInfo.id === sourceId);

            return source ? [source.basicInfo.side] : [];
        })
    );

    if (sides.size === 0) return [];

    return ps
        .filter((o) => sides.has(o.basicInfo.side))
        .map((o) => o.basicInfo.id);
}
