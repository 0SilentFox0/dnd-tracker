import { useMemo } from 'react';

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

// deps rely on the fixed useMutation result key set; any field change replaces the whole actions slice
// useMutation returns a fresh result object each render; keep the previous actions while every field of every mutation is unchanged
function useStableActions(actions: BattleSceneActions) {
    const fields = Object.values(actions).flatMap((m) => Object.values(m));

    // eslint-disable-next-line react-hooks/exhaustive-deps -- the mutation set and result shape are fixed, so the deps length is constant
    return useMemo(() => actions, fields);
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
