import { ParticipantSide } from '@/lib/constants/battle';
import type { QueueEntry } from '@/lib/utils/battle/view/queue';
import {
    renameAction,
    renameEffects,
} from '@/lib/utils/battle/view/rename';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle-actions';
import type { IllusionDisguise } from '@/types/battle-grid';

export type DisguiseOf = (targetId: string) => IllusionDisguise | undefined;

export const maskParticipant = (
    p: BattleParticipant,
    d: IllusionDisguise
): BattleParticipant => ({
    ...p,
    basicInfo: {
        ...p.basicInfo,
        name: d.name,
        avatar: d.avatar,
        side: ParticipantSide.ENEMY,
    },
});

export const maskParticipantBy = (
    p: BattleParticipant,
    disguiseOf: DisguiseOf,
    names?: ReadonlyMap<string, string>
): BattleParticipant => {
    const d = disguiseOf(p.basicInfo.id);

    const own = p.battleData.activeEffects;

    const effects = own && renameEffects(own, disguiseOf, names);

    const base =
        effects && effects !== own
            ? {
                  ...p,
                  battleData: {
                      ...p.battleData,
                      activeEffects: effects as ActiveEffect[],
                  },
              }
            : p;

    return d ? maskParticipant(base, d) : base;
};

export const maskEffectMap = (
    map: ReadonlyMap<string, ActiveEffect[]>,
    disguiseOf: DisguiseOf,
    names?: ReadonlyMap<string, string>
): Map<string, ActiveEffect[]> =>
    new Map(
        [...map].map(([id, list]) => [
            id,
            renameEffects(list, disguiseOf, names) as ActiveEffect[],
        ])
    );

export const maskQueueBy = (
    queue: QueueEntry[],
    disguiseOf: DisguiseOf,
    names?: ReadonlyMap<string, string>
): QueueEntry[] =>
    queue.map((e) =>
        e.kind === 'round'
            ? e
            : {
                  ...e,
                  participant: maskParticipantBy(
                      e.participant,
                      disguiseOf,
                      names
                  ),
              }
    );

export const maskBattleBy = <
    T extends {
        initiativeOrder: BattleParticipant[];
        battleLog?: BattleAction[];
    },
>(
    battle: T,
    disguiseOf: DisguiseOf,
    viewerNames?: ReadonlyMap<string, string>
): T => ({
    ...battle,
    initiativeOrder: battle.initiativeOrder.map((p) =>
        maskParticipantBy(p, disguiseOf, viewerNames)
    ),
    ...(battle.battleLog && {
        battleLog: battle.battleLog.map((e) =>
            renameAction(e, disguiseOf, viewerNames)
        ),
    }),
});
