import { useMemo } from 'react';

import type {
    BattleSceneActions,
    BattleSceneIntents,
    BattleSceneRun,
    BattleSceneValue,
} from '@/lib/hooks/battle/types';

export interface BattleSceneIntentsSlice {
    intents: BattleSceneIntents;
}

/** Launchers only, stable for the whole battle; pending and failed flags are in `BattleSceneStatusSlice`. */
export interface BattleSceneActionsSlice {
    actions: BattleSceneRun;
}

export type BattleSceneOp = keyof BattleSceneActions;

export interface BattleSceneStatusSlice {
    anyPending: boolean;
    pending: ReadonlySet<BattleSceneOp>;
    failed: ReadonlySet<BattleSceneOp>;
}

export function useBattleSceneActionsValue({
    actions,
}: Pick<BattleSceneValue, 'actions'>): BattleSceneActionsSlice {
    const { system } = actions;

    const launchers = Object.values(actions).flatMap((m) => [
        m.mutate,
        m.mutateAsync,
    ]);

    return useMemo(
        () => ({
            actions: {
                ...Object.fromEntries(
                    Object.entries(actions).map(
                        ([op, { mutate, mutateAsync }]) => [
                            op,
                            { mutate, mutateAsync },
                        ]
                    )
                ),
                // module hooks read `isSystemActionPending(actions.system, …)`
                system,
            } as BattleSceneRun,
        }),
        // eslint-disable-next-line react-hooks/exhaustive-deps -- useMutation returns a fresh object each render, its launchers are stable; the mutation set is fixed, so the deps length is constant
        [...launchers, system?.isPending, system?.variables]
    );
}

const opsWhere = (
    actions: BattleSceneActions,
    flag: 'isPending' | 'isError'
) =>
    Object.entries(actions)
        .filter(([, m]) => m[flag])
        .map(([op]) => op)
        .join(' ');

const opSet = (ops: string) =>
    new Set(ops ? ops.split(' ') : []) as ReadonlySet<BattleSceneOp>;

export function useBattleSceneStatusValue({
    actions,
    anyPending,
}: Pick<BattleSceneValue, 'actions' | 'anyPending'>): BattleSceneStatusSlice {
    const pendingOps = opsWhere(actions, 'isPending');

    const failedOps = opsWhere(actions, 'isError');

    return useMemo(
        () => ({
            anyPending,
            pending: opSet(pendingOps),
            failed: opSet(failedOps),
        }),
        [anyPending, pendingOps, failedOps]
    );
}

export function useBattleSceneIntentsValue(
    value: BattleSceneValue
): BattleSceneIntentsSlice {
    const { intents } = value;

    const { attack, spellBook, mapAim, mapPick, attackReady } = intents;

    return useMemo(
        () => ({ intents }),
        // eslint-disable-next-line react-hooks/exhaustive-deps -- the intents object is rebuilt every render; its fields decide identity
        [attack, spellBook, mapAim, mapPick, attackReady]
    );
}
