'use client';

import { type Dispatch, useEffect, useMemo, useRef } from 'react';

import type {
    useBattleSceneActions,
    useBattleSceneData,
} from '@/lib/hooks/battle/scene/context/useBattleScene';
import type { TurnGateControls } from '@/lib/hooks/battle/types';
import {
    TURN_SKIP_MS,
    type turnFlow,
    type TurnGateOutcome,
} from '@/lib/utils/battle/flows';

/** The controls of the check that opens a turn, alive as long as the turn's panel */
export function useTurnGate(
    scene: {
        readBattle: ReturnType<typeof useBattleSceneData>['readBattle'];
        actions: ReturnType<typeof useBattleSceneActions>['actions'];
    },
    dispatch: Dispatch<Parameters<typeof turnFlow>[1]>
) {
    const skipTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const lifetime = useRef<AbortController | null>(null);

    useEffect(() => {
        const controller = new AbortController();

        lifetime.current = controller;

        return () => {
            if (skipTimer.current) clearTimeout(skipTimer.current);

            controller.abort();
        };
    }, []);

    const sceneRef = useRef(scene);

    sceneRef.current = scene;

    const gate = useMemo<TurnGateControls>(
        () => ({
            get signal() {
                return lifetime.current?.signal;
            },
            resolve: (result: TurnGateOutcome) =>
                dispatch({ type: 'GATE_RESULT', result }),
            skipTurn: () => {
                const live = sceneRef.current;

                // the version is pinned now: if the DM passes the turn first, the timer gets 409 instead of skipping the next player
                const expectedVersion = live.readBattle()?.version;

                skipTimer.current = setTimeout(
                    () =>
                        live.actions.nextTurn.mutate(
                            { expectedVersion },
                            { onError: () => dispatch({ type: 'RECOVER' }) }
                        ),
                    TURN_SKIP_MS
                );
            },
        }),
        [dispatch]
    );

    return { gate, lifetime };
}
