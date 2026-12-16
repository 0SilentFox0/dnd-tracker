'use client';

import { useEffect, useState } from 'react';

import { nextFlashIn } from '../weather/storm';

export function useFlashSchedule(enabled: boolean, rand = Math.random): number {
    const [count, setCount] = useState(0);

    useEffect(() => {
        if (!enabled) return;

        let timer: ReturnType<typeof setTimeout>;

        const schedule = () => {
            timer = setTimeout(() => {
                setCount((c) => c + 1);
                schedule();
            }, nextFlashIn(rand) * 1000);
        };

        schedule();

        return () => clearTimeout(timer);
    }, [enabled, rand]);

    return count;
}
