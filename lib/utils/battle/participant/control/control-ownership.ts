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
interface Owned {
    basicInfo?: Partial<BattleParticipant['basicInfo']>;
    battleData?: Partial<BattleParticipant['battleData']>;
}

const hiddenDm = (owner: string | undefined, dm: DmIds) =>
    !!owner && owner !== CONTROLLED_BY_DM && isDmOwner(owner, dm);

function ownerWithoutDmIds<T extends Owned>(value: T, dm: DmIds): T {
    const { basicInfo, battleData } = value;

    const effects = battleData?.activeEffects;

    const charmed = effects?.some((e) =>
        hiddenDm(e.charmOrigin?.controlledBy, dm)
    );

    const owned = hiddenDm(basicInfo?.controlledBy, dm);

    if (!owned && !charmed) return value;

    return {
        ...value,
        ...(owned && {
            basicInfo: { ...basicInfo, controlledBy: CONTROLLED_BY_DM },
        }),
        ...(charmed && {
            battleData: {
                ...battleData,
                activeEffects: effects?.map((e) =>
                    e.charmOrigin &&
                    hiddenDm(e.charmOrigin.controlledBy, dm)
                        ? {
                              ...e,
                              charmOrigin: {
                                  ...e.charmOrigin,
                                  controlledBy: CONTROLLED_BY_DM,
                              },
                          }
                        : e
                ),
            },
        }),
    };
}

export const withoutDmIds = <T extends Owned>(
    participants: T[],
    dm: DmIds
): T[] => {
    const known = participants.map((p) => ownerWithoutDmIds(p, dm));

    return known.some((p, i) => p !== participants[i]) ? known : participants;
};
