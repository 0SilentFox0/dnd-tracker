import { useMemo, useState } from 'react';

import type {
    BattleSceneActions,
    BattleSceneIntents,
    BattleSceneValue,
} from '@/lib/hooks/battle/types';

export interface BattleSceneIntentsSlice {
    intents: BattleSceneIntents;
}

export interface BattleSceneActionsSlice {
    actions: BattleSceneActions;
    anyPending: boolean;
}

function shallowEqual(a: object, b: object) {
    const ka = Object.keys(a);

    return (
        ka.length === Object.keys(b).length &&
        ka.every((k) =>
            Object.is(
                (a as Record<string, unknown>)[k],
                (b as Record<string, unknown>)[k]
            )
        )
    );
}

function stabilize(
    last: BattleSceneActions,
    actions: BattleSceneActions
): BattleSceneActions {
    const old = last as unknown as Record<string, object>;

    const entries = Object.entries(actions).map(([k, v]) => [
        k,
        old[k] && shallowEqual(old[k], v) ? old[k] : v,
    ]);

    const same =
        entries.length === Object.keys(old).length &&
        entries.every(([k, v]) => old[k as string] === v);

    return same ? last : (Object.fromEntries(entries) as BattleSceneActions);
}

// useMutation returns a fresh result object each render; keep the previous one while its fields are unchanged
function useStableActions(actions: BattleSceneActions) {
    const [stable, setStable] = useState(actions);

    const next = stabilize(stable, actions);

    if (next !== stable) setStable(next);

    return next;
}

export function useBattleSceneActionsValue(
    value: BattleSceneValue
): BattleSceneActionsSlice {
    const actions = useStableActions(value.actions);

    const { anyPending } = value;

    return useMemo(() => ({ actions, anyPending }), [actions, anyPending]);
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
