'use client';

import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';

import { setFxBusy } from '@/lib/hooks/battle/fx/fx-busy';
import { useFxHeld } from '@/lib/hooks/battle/fx/fx-hold';
import { fireFxImpact } from '@/lib/hooks/battle/fx/fx-impact';
import { useSystemDice } from '@/lib/hooks/battle/fx/useSystemDice';
import { useModeView } from '@/lib/hooks/battle/modes/useModeView';
import { usePageHidden } from '@/lib/hooks/common';
import {
    advanceFxQueue,
    INITIAL_FX_QUEUE,
    MAX_FX_QUEUE,
    sameKeys,
    shiftFxQueue,
    type SystemFx,
} from '@/lib/utils/battle/fx';

export function useBattleFxQueue(enabled: boolean, fx?: SystemFx) {
    const { fxLog: log } = useModeView();

    const held = useFxHeld();

    const dice = useSystemDice(fx);

    const onDone = useRef(new Map<string, () => void>());

    useEffect(() => {
        for (const d of dice) if (d.onDone) onDone.current.set(d.key, d.onDone);
    }, [dice]);

    const hidden = usePageHidden();

    const active = enabled && !hidden;

    const diceKeys = dice.map((d) => d.key);

    const [state, setState] = useState(INITIAL_FX_QUEUE);

    if (
        state.log !== log ||
        !sameKeys(state.dice, diceKeys) ||
        (!active && state.queue.length)
    )
        setState(advanceFxQueue(state, { log, dice }, active));

    // an action absent from the queue (already played, skipped, trimmed, before page open, FX off) must not hold the hit frame
    useEffect(() => {
        const queued = new Set(state.queue.map((s) => s.actionId));

        for (const action of log.slice(-MAX_FX_QUEUE))
            if (!queued.has(action.id)) fireFxImpact(action.id);
    }, [log, state.queue]);

    const busy = active && state.queue.length > 0;

    // before paint: the result screen must not appear over the roll in the same frame
    useLayoutEffect(() => setFxBusy(busy), [busy]);

    useEffect(() => {
        const callbacks = onDone.current;

        return () => {
            setFxBusy(false);
            callbacks.clear();
        };
    }, []);

    const done = useCallback((key: string) => {
        onDone.current.get(key)?.();
        onDone.current.delete(key);

        setState((s) => shiftFxQueue(s, key));
    }, [setState]);

    return {
        current: active && !held ? (state.queue[0] ?? null) : null,
        queue: state.queue,
        done,
        active,
    };
}
