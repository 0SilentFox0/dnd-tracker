'use client';

import { useEffect, useRef } from 'react';

import type { BattleAction } from '@/types/battle-actions';
import type { LogLine } from '@/types/text';

const PLAN_MESSAGE_KEY = 'battleLog.dm.planMessage';

export function usePlanMessageToast(
    log: BattleAction[] | undefined,
    isDM: boolean,
    show: (message: string) => void,
    text: (line: LogLine) => string
) {
    const seen = useRef<number | null>(null);

    useEffect(() => {
        if (!log) return;

        const last = log.reduce((max, a) => Math.max(max, a.actionIndex), 0);

        const from = seen.current;

        seen.current = last;

        // the first snapshot is history, not news
        if (from === null || isDM) return;

        for (const action of log) {
            if (action.actionIndex <= from || action.isCancelled) continue;

            const line = action.log?.find(
                (l) => typeof l !== 'string' && l.message === PLAN_MESSAGE_KEY
            );

            if (line) show(text(line));
        }
    }, [log, isDM, show, text]);
}
