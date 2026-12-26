import { ParticipantSide } from '@/lib/constants/battle';
import { isFallen } from '@/lib/utils/battle/grid/occupancy';
import {
    type DmIds,
    isDmOwner,
} from '@/lib/utils/battle/participant/control/control-ownership';
import type { BattleParticipant } from '@/types/battle';

type UserIds = readonly (string | null)[];

/** Players by id, with `shareAllies` together with their whole side. The DM is none of them: null where a rule takes `Lookers`. */
export interface Lookers {
    userIds: UserIds;
    shareAllies: boolean;
    dmUserIds: DmIds;
}

/** Whose creatures are looked through: those of the players `userIds` and everybody on `sides` */
export interface Eyes {
    userIds: UserIds;
    sides: ReadonlySet<ParticipantSide>;
}

/** Has eyes on the map, a dying creature too */
export const standsOnMap = (p: BattleParticipant): boolean =>
    !!p.battleData.position &&
    !p.battleData.reserved &&
    !p.battleData.escaped &&
    !isFallen(p);

/** The players that own somebody in the battle */
export const playerIdsOf = (
    participants: readonly BattleParticipant[],
    dmUserIds: DmIds
): string[] => [
    ...new Set(
        participants
            .map((p) => p.basicInfo.controlledBy)
            .filter((id) => !isDmOwner(id, dmUserIds))
    ),
];

/** The sides of the players `userIds`: a fallen hero still has allies, a fallen enemy a player was given has not */
export const sidesOf = (
    participants: readonly BattleParticipant[],
    userIds: UserIds
): Set<ParticipantSide> =>
    new Set(
        participants
            .filter(
                (p) =>
                    userIds.includes(p.basicInfo.controlledBy) &&
                    (p.basicInfo.side === ParticipantSide.ALLY ||
                        standsOnMap(p))
            )
            .map((p) => p.basicInfo.side)
    );

/** Who looks, on the server and on the client alike: without a creature of their own standing on the map a player looks through those of the whole party and its side, where a DM may play a hero too. */
export function lookersOf(
    participants: readonly BattleParticipant[],
    { userIds, shareAllies, dmUserIds }: Lookers
): Eyes {
    const stands = participants.some(
        (p) => userIds.includes(p.basicInfo.controlledBy) && standsOnMap(p)
    );

    if (stands)
        return {
            userIds,
            sides: shareAllies ? sidesOf(participants, userIds) : new Set(),
        };

    const players = playerIdsOf(participants, dmUserIds);

    return {
        userIds: players,
        sides: sidesOf(participants, players).add(ParticipantSide.ALLY),
    };
}
