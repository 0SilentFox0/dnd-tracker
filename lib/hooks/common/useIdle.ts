'use client';

import { useEffect, useState } from 'react';

const ACTIVITY_EVENTS = [
    'pointermove',
    'pointerdown',
    'keydown',
    'touchstart',
    'focusin',
] as const;

export function useIdle(ms: number, enabled = true): boolean {
    const [idle, setIdle] = useState(false);

    useEffect(() => {
        if (!enabled) return;

        let timer: ReturnType<typeof setTimeout>;

        const arm = () => {
            clearTimeout(timer);
            timer = setTimeout(() => setIdle(true), ms);
        };

        const onActivity = () => {
            setIdle(false);
            arm();
        };

        arm();

        ACTIVITY_EVENTS.forEach((e) =>
            window.addEventListener(e, onActivity, { passive: true })
        );

        return () => {
            clearTimeout(timer);
            setIdle(false);
            ACTIVITY_EVENTS.forEach((e) =>
                window.removeEventListener(e, onActivity)
            );
        };
    }, [ms, enabled]);

    return enabled && idle;
}
