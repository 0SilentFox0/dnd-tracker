'use client';

import { type RefObject, useEffect } from 'react';

import { clamp } from '@/lib/utils/common/clamp';

const GAP = 16;

/** How far a sticky column has slid up past its resting `top`, 0 when it fits the viewport. */
export function nextStickyShift(
    shift: number,
    scrolledBy: number,
    overflow: number
): number {
    return clamp(shift + scrolledBy, 0, Math.max(overflow, 0));
}

/**
 * A sticky column taller than the viewport moves with the page: down to its bottom edge,
 * back to its top as soon as the page scrolls up. CSS subtracts `--sticky-shift` from `top`.
 */
export function useTallSticky(
    ref: RefObject<HTMLElement | null>,
    enabled: boolean
) {
    useEffect(() => {
        const el = ref.current;

        if (!el || !enabled) return;

        let shift = 0;

        let lastY = window.scrollY;

        const update = () => {
            const style = getComputedStyle(el);

            const restTop = (parseFloat(style.top) || 0) + shift;

            const dock =
                parseFloat(style.getPropertyValue('--call-dock-h')) || 0;

            const overflow =
                restTop + el.offsetHeight + GAP + dock - window.innerHeight;

            const next = nextStickyShift(
                shift,
                window.scrollY - lastY,
                overflow
            );

            lastY = window.scrollY;

            if (next === shift) return;

            shift = next;
            el.style.setProperty('--sticky-shift', `${shift}px`);
        };

        const observer = new ResizeObserver(update);

        observer.observe(el);
        window.addEventListener('scroll', update, { passive: true });
        window.addEventListener('resize', update);

        return () => {
            observer.disconnect();
            window.removeEventListener('scroll', update);
            window.removeEventListener('resize', update);
            el.style.removeProperty('--sticky-shift');
        };
    }, [ref, enabled]);
}
