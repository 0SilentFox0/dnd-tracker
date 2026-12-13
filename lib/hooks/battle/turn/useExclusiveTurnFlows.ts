'use client';

import { useEffect, useRef } from 'react';

export type TurnFlow = { open: boolean; close: () => void };

export function flowsToClose<K extends string>(
    prev: Record<K, boolean>,
    next: Record<K, boolean>
): K[] {
    const keys = Object.keys(next) as K[];

    const opened = keys.filter((k) => next[k] && !prev[k]);

    return opened.length === 0
        ? []
        : keys.filter((k) => next[k] && !opened.includes(k));
}

export function useExclusiveTurnFlows<K extends string>(
    flows: Record<K, TurnFlow>
) {
    const latest = useRef(flows);

    const keys = Object.keys(flows) as K[];

    const signature = keys.map((k) => (flows[k].open ? '1' : '0')).join('');

    const prev = useRef<Record<K, boolean> | null>(null);

    useEffect(() => {
        latest.current = flows;
    });

    useEffect(() => {
        const current = latest.current;

        const next = Object.fromEntries(
            (Object.keys(current) as K[]).map((k) => [k, current[k].open])
        ) as Record<K, boolean>;

        if (prev.current)
            for (const k of flowsToClose(prev.current, next)) current[k].close();

        prev.current = next;
    }, [signature]);
}
