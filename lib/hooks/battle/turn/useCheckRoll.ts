'use client';

import { BattleStatus } from '@/lib/constants/battle';
import { CONTROLLED_BY_DM } from '@/lib/constants/characters';
import {
    useBattleSceneActions,
    useBattleSceneData,
    useBattleSceneStatus,
} from '@/lib/hooks/battle/scene/context/useBattleScene';
import { openChecksOf } from '@/lib/utils/battle/checks/queue';
import type { BattleParticipant } from '@/types/battle';
import type { PendingCheck } from '@/types/battle/checks';

export interface RollableCheck {
    roller: BattleParticipant;
    check: PendingCheck;
    abilityName: string;
    /** false: the DM may roll it for a player, but it does not pop up by itself */
    own: boolean;
}

const abilityNameOf = (p: BattleParticipant, c: PendingCheck): string =>
    c.fallback?.name ??
    p.battleData.resolvedAbilities?.find((a) => a.key === c.abilityKey)?.name ??
    '';

export function useCheckRoll(): {
    mine: RollableCheck[];
    waitingFor: string[];
    pending: boolean;
    actions: {
        submit(checkId: string, dice: number[]): void;
        auto(checkId: string): void;
        autoAll(): void;
    };
} {
    const { battle, viewer } = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    const { pending } = useBattleSceneStatus();

    const rollers =
        battle.status === BattleStatus.ACTIVE
            ? (battle.initiativeOrder ?? [])
            : [];

    const open = rollers.flatMap((roller) =>
        openChecksOf(roller).map((check) => ({ roller, check }))
    );

    const controlledBy = (p: BattleParticipant) => p.basicInfo.controlledBy;

    const isOwn = (p: BattleParticipant) =>
        (!!viewer.userId && controlledBy(p) === viewer.userId) ||
        (viewer.isDM && controlledBy(p) === CONTROLLED_BY_DM);

    const mine = viewer.readOnly
        ? []
        : open
              .filter(
                  // no dice: the view hides the numbers from this viewer
                  ({ roller, check }) =>
                      !!check.dice && (viewer.isDM || isOwn(roller))
              )
              .map(({ roller, check }) => ({
                  roller,
                  check,
                  abilityName: abilityNameOf(roller, check),
                  own: isOwn(roller),
              }))
              .sort((a, b) => Number(b.own) - Number(a.own));

    const waitingFor = [
        ...new Set(
            open
                .filter(({ roller }) => !isOwn(roller))
                .map(({ roller }) => roller.basicInfo.name)
        ),
    ];

    const send = (
        entries: readonly RollableCheck[],
        dice: number[] | 'auto'
    ) => {
        if (entries.length === 0) return;

        actions.checkRoll.mutate({
            rolls: entries.map(({ roller, check }) => ({
                participantId: roller.basicInfo.id,
                checkId: check.id,
                dice,
            })),
        });
    };

    const only = (checkId: string) => mine.filter((m) => m.check.id === checkId);

    return {
        mine,
        waitingFor,
        pending: pending.has('checkRoll'),
        actions: {
            submit: (checkId, dice) => send(only(checkId), dice),
            auto: (checkId) => send(only(checkId), 'auto'),
            autoAll: () =>
                send(
                    mine.filter((m) => m.own),
                    'auto'
                ),
        },
    };
}
