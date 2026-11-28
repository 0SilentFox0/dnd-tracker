'use client';

import { useState } from 'react';

export type SceneDrawerKey = 'log' | 'reserve';

type LogHandle = { open: boolean; show: () => void; close: () => void };

export function useSceneDrawers(log: LogHandle) {
    const [reserveOpen, setReserveOpen] = useState(false);

    const [seenLogOpen, setSeenLogOpen] = useState(log.open);

    if (log.open !== seenLogOpen) {
        setSeenLogOpen(log.open);

        if (log.open) setReserveOpen(false);
    }

    const drawer: Exclude<SceneDrawerKey, 'log'> | null = reserveOpen
        ? 'reserve'
        : null;

    const active: SceneDrawerKey | null = log.open ? 'log' : drawer;

    const toggle = (key: SceneDrawerKey) => {
        if (key === 'log') {
            setReserveOpen(false);

            if (log.open) log.close();
            else log.show();

            return;
        }

        if (log.open) log.close();

        setReserveOpen((prev) => !prev);
    };

    const onOpenChange =
        (_key: Exclude<SceneDrawerKey, 'log'>) => (open: boolean) =>
            setReserveOpen(open);

    return { drawer, active, toggle, onOpenChange };
}
