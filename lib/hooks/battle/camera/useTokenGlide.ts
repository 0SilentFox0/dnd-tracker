import { useEffect, useRef } from 'react';

import { clamp } from '@/lib/utils/common/clamp';

export interface GlideFrame {
    left: string;
    top: string;
}

const STEP_MS = 120;

const MIN_MS = 220;

const MAX_MS = 1500;

export function useTokenGlide<T extends HTMLElement>(
    frames: readonly GlideFrame[] | null
) {
    const ref = useRef<T>(null);

    useEffect(() => {
        const el = ref.current;

        if (!el || !frames || frames.length < 2 || !el.animate) return;

        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
            return;

        el.animate(
            frames.map((f) => ({ ...f })),
            {
                duration: clamp((frames.length - 1) * STEP_MS, MIN_MS, MAX_MS),
                easing: 'linear',
            }
        );
    }, [frames]);

    return ref;
}
