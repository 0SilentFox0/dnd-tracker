'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { prefersReducedMotion } from './media-query';

interface CountUpOptions {
    duration?: number;
    enabled?: boolean;
    animateOnMount?: boolean;
}

const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** Counts 0 → target once on mount (SSR/first paint shows the real value; skip with `animateOnMount: false`), then tweens between later targets; instant under reduced motion. */
export function useCountUp(
    target: number,
    {
        duration = 700,
        enabled = true,
        animateOnMount = true,
    }: CountUpOptions = {}
): number {
    const [value, setValue] = useState(target);

    const shown = useRef(target);

    const mounted = useRef(false);

    useLayoutEffect(() => {
        // Suspense re-runs layout effects, but not passive ones, when it shows hidden content again
        if (mounted.current) return;

        mounted.current = true;

        if (!enabled || !animateOnMount || prefersReducedMotion()) return;

        shown.current = 0;
        setValue(0);
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        if (!enabled || prefersReducedMotion() || shown.current === target) {
            shown.current = target;
            setValue(target);

            return;
        }

        const from = shown.current;

        let start: number | null = null;

        let frame = 0;

        const tick = (now: number) => {
            start ??= now;

            const t = Math.min(1, (now - start) / duration);

            shown.current = from + (target - from) * easeOut(t);
            setValue(Math.round(shown.current));

            if (t < 1) frame = requestAnimationFrame(tick);
        };

        frame = requestAnimationFrame(tick);

        return () => cancelAnimationFrame(frame);
    }, [target, duration, enabled]);

    return value;
}
