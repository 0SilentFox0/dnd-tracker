'use client';

import { BattleStatus } from '@/lib/constants/battle';
import { CONTROLLED_BY_DM } from '@/lib/constants/characters';
import {
    useBattleSceneActions,
    useBattleSceneData,
    useBattleSceneStatus,
} from '@/lib/hooks/battle/scene/context/useBattleScene';
import type { CheckRollInput } from '@/lib/schemas/battle/battles';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';
import { openChecksOf } from '@/lib/utils/battle/checks/queue';
import {
    type StrikeDice,
    strikeDiceOf,
} from '@/lib/utils/battle/checks/strike-dice';
import type { BattleParticipant } from '@/types/battle';
import type { PendingEntry } from '@/types/battle/checks';
import type { LogLine } from '@/types/text';

export interface RollableCheck {
    roller: BattleParticipant;
    check: PendingEntry;
    abilityName: LogLine;
    /** Only of a strike back a person can roll */
    strike?: { target: string; dice: StrikeDice | null };
    /** false: the DM may roll it for a player, but it does not pop up by itself */
    own: boolean;
}

export type RolledDice = CheckRollInput['rolls'][number]['dice'];

/** Without numbers the view hides the entry from this viewer */
const visible = (c: PendingEntry): boolean =>
    c.kind === 'strike' ? !!c.targetId : !!c.dice;

const abilityNameOf = (p: BattleParticipant, c: PendingEntry): LogLine => {
    const ability =
        (c.kind === 'strike' ? c.ability : c.fallback) ??
        p.battleData.resolvedAbilities?.find((a) => a.key === c.abilityKey);

    return ability ? abilityLabel(ability) : '';
};

export function useCheckRoll(): {
    mine: RollableCheck[];
    waitingFor: string[];
    pending: boolean;
    actions: {
        submit(checkId: string, dice: Exclude<RolledDice, 'auto'>): void;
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

    const strikeOf = (check: PendingEntry) => {
        if (check.kind !== 'strike') return undefined;

        const target = rollers.find(
            (p) => p.basicInfo.id === check.targetId
        );

        return {
            target: target?.basicInfo.name ?? '',
            dice: strikeDiceOf(rollers, check, {
                rules: battle.rules,
                round: battle.currentRound,
                map: battle.map,
            }),
        };
    };

    const mine = viewer.readOnly
        ? []
        : open
              .filter(
                  ({ roller, check }) =>
                      visible(check) && (viewer.isDM || isOwn(roller))
              )
              .map(({ roller, check }) => ({
                  roller,
                  check,
                  abilityName: abilityNameOf(roller, check),
                  own: isOwn(roller),
                  strike: strikeOf(check),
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
        dice: RolledDice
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
