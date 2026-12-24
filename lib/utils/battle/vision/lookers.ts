import { CONTROLLED_BY_DM } from '@/lib/constants/characters';
import { isFallen } from '@/lib/utils/battle/grid/occupancy';
import type { BattleParticipant } from '@/types/battle';

/** Players by id, with `shareAllies` together with their whole side. The DM is none of them: null where a rule takes `Lookers`. */
export interface Lookers {
    userIds: readonly (string | null)[];
    shareAllies: boolean;
}

/** Has eyes on the map, a dying creature too */
export const standsOnMap = (p: BattleParticipant): boolean =>
    !!p.battleData.position &&
    !p.battleData.reserved &&
    !p.battleData.escaped &&
    !isFallen(p);

/** The players that own somebody in the battle */
export const playerIdsOf = (
    participants: readonly BattleParticipant[]
): string[] => [
    ...new Set(
        participants
            .map((p) => p.basicInfo.controlledBy)
            .filter((id) => id !== CONTROLLED_BY_DM)
    ),
];

/** Who looks, on the server and on the client alike: without a creature of their own standing on the map a player looks through those of the whole party and its side. */
export const lookersOf = (
    participants: readonly BattleParticipant[],
    { userIds, shareAllies }: Lookers
): Lookers =>
    participants.some(
        (p) => userIds.includes(p.basicInfo.controlledBy) && standsOnMap(p)
    )
        ? { userIds, shareAllies }
        : { userIds: playerIdsOf(participants), shareAllies: true };
