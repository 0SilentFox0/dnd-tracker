'use client';

import { useEffect, useState } from 'react';

export function useNow(stepMs: number, active = true): number {
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        if (!active) return;

        const id = setInterval(() => setNow(Date.now()), stepMs);

        return () => clearInterval(id);
    }, [stepMs, active]);

    return now;
}
