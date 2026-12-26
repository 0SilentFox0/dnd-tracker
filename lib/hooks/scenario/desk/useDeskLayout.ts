'use client';

import { useCallback, useLayoutEffect, useState } from 'react';

// must match the `@container desk` breakpoints in scenario-desk.css
export const SCENES_DRAWER_MAX = 800;
export const CONTEXT_DRAWER_MAX = 1040;

export type DeskLayout = {
    ref: (el: HTMLElement | null) => void;
    measured: boolean;
    scenesInDrawer: boolean;
    contextInDrawer: boolean;
};

export function useDeskLayout(): DeskLayout {
    const [el, setEl] = useState<HTMLElement | null>(null);

    const [width, setWidth] = useState<number | null>(null);

    const ref = useCallback((node: HTMLElement | null) => setEl(node), []);

    // before paint, so the context zone is not seen empty on desktop
    useLayoutEffect(() => {
        if (!el) return;

        const measure = () => setWidth(el.getBoundingClientRect().width);

        measure();

        if (typeof ResizeObserver === 'undefined') return;

        const observer = new ResizeObserver(measure);

        observer.observe(el);

        return () => observer.disconnect();
    }, [el]);

    return {
        ref,
        measured: width !== null,
        scenesInDrawer: width !== null && width <= SCENES_DRAWER_MAX,
        contextInDrawer: width !== null && width <= CONTEXT_DRAWER_MAX,
    };
}
