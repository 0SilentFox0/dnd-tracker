'use client';

import { type RefObject, useEffect } from 'react';

const VAR = '--call-dock-h';

export function useDockHeightVar(ref: RefObject<HTMLElement | null>,
    active = true
): void {
    useEffect(() => {
        const el = ref.current;

        if (!active || !el) return;

        const root = document.documentElement;

        const apply = () =>
            root.style.setProperty(VAR, `${el.offsetHeight + 8}px`);

        apply();

        const observer = new ResizeObserver(apply);

        observer.observe(el);

        return () => {
            observer.disconnect();
            root.style.removeProperty(VAR);
        };
    }, [ref, active]);
}
