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

/** Launchers only, stable for the whole battle; the state of the operations is in `BattleSceneStatusSlice`. */
export interface BattleSceneActionsSlice {
    actions: BattleSceneRun;
}

export type BattleSceneOp = keyof BattleSceneActions;

export interface BattleSceneStatusSlice {
    anyPending: boolean;
    pending: ReadonlySet<BattleSceneOp>;
    failed: ReadonlySet<BattleSceneOp>;
    /** The module action in flight: all of them share the one `system` operation. */
    systemAction: string | null;
}

export function useBattleSceneActionsValue({
    actions,
}: Pick<BattleSceneValue, 'actions'>): BattleSceneActionsSlice {
    const launchers = Object.values(actions).flatMap((m) => [
        m.mutate,
        m.mutateAsync,
    ]);

    return useMemo(
        () => ({
            actions: Object.fromEntries(
                Object.entries(actions).map(([op, { mutate, mutateAsync }]) => [
                    op,
                    { mutate, mutateAsync },
                ])
            ) as BattleSceneRun,
        }),
        // eslint-disable-next-line react-hooks/exhaustive-deps -- useMutation returns a fresh object each render, its launchers are stable; the mutation set is fixed, so the deps length is constant
        launchers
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

    const systemAction = actions.system?.isPending
        ? (actions.system.variables?.action ?? null)
        : null;

    return useMemo(
        () => ({
            anyPending,
            pending: opSet(pendingOps),
            failed: opSet(failedOps),
            systemAction,
        }),
        [anyPending, pendingOps, failedOps, systemAction]
    );
}

export function useBattleSceneIntentsValue(
    value: BattleSceneValue
): BattleSceneIntentsSlice {
    const {
        attack,
        requestAttack,
        clearAttack,
        spellBook,
        requestSpellBook,
        clearSpellBook,
        mapAim,
        setMapAim,
        mapPick,
        setMapPick,
        attackReady,
        setAttackReady,
    } = value.intents;

    return useMemo(
        () => ({
            intents: {
                attack,
                requestAttack,
                clearAttack,
                spellBook,
                requestSpellBook,
                clearSpellBook,
                mapAim,
                setMapAim,
                mapPick,
                setMapPick,
                attackReady,
                setAttackReady,
            },
        }),
        [
            attack,
            requestAttack,
            clearAttack,
            spellBook,
            requestSpellBook,
            clearSpellBook,
            mapAim,
            setMapAim,
            mapPick,
            setMapPick,
            attackReady,
            setAttackReady,
        ]
    );
}
