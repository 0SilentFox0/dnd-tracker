import { ParticipantSide, ParticipantSourceType } from '@/lib/constants/battle';
import { CONTROLLED_BY_DM } from '@/lib/constants/characters';
import type { BattleParticipant } from '@/types/battle';

/** The campaign's DMs: an NPC hero is stored with the real id of the one who made it, a unit with 'dm' */
export type DmIds = string | null | readonly string[];

export const isDmOwner = (owner: string, dm: DmIds): boolean =>
    owner === CONTROLLED_BY_DM ||
    (typeof dm === 'string' ? owner === dm : !!dm?.includes(owner));

/** Every DM of the battle's campaign, for whoever has a mutation context */
export const dmIdsIn = (ctx: {
    meta: { dmUserIds?: readonly string[] };
    isDM: boolean;
    userId: string;
}): DmIds => ctx.meta.dmUserIds ?? (ctx.isDM ? ctx.userId : null);

export const controlledByDm = (p: BattleParticipant, dm: DmIds) =>
    isDmOwner(p.basicInfo.controlledBy, dm);

export const isRealPlayer = (p: BattleParticipant, dm: DmIds) =>
    p.basicInfo.sourceType === ParticipantSourceType.CHARACTER &&
    !controlledByDm(p, dm);

/** A creature of a player, or a hero a DM plays on the side of the party */
export const isPlayed = (p: BattleParticipant, dm: DmIds) =>
    !controlledByDm(p, dm) ||
    (p.basicInfo.controlledBy !== CONTROLLED_BY_DM &&
        p.basicInfo.side === ParticipantSide.ALLY);

/** As the players' clients know the owners: they are told no id of a DM */
export const withoutDmIds = (
    participants: BattleParticipant[],
    dm: DmIds
): BattleParticipant[] => {
    const known = participants.map((p) =>
        p.basicInfo.controlledBy !== CONTROLLED_BY_DM && controlledByDm(p, dm)
            ? {
                  ...p,
                  basicInfo: { ...p.basicInfo, controlledBy: CONTROLLED_BY_DM },
              }
            : p
    );

    return known.some((p, i) => p !== participants[i]) ? known : participants;
};
