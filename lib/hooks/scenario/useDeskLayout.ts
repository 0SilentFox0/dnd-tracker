'use client';

import { useCallback, useEffect, useState } from 'react';

// must match the `@container desk` breakpoints in scenario-desk.css
export const SCENES_DRAWER_MAX = 800;
export const CONTEXT_DRAWER_MAX = 1040;

export type DeskLayout = {
    ref: (el: HTMLElement | null) => void;
    scenesInDrawer: boolean;
    contextInDrawer: boolean;
};

export function useDeskLayout(): DeskLayout {
    const [el, setEl] = useState<HTMLElement | null>(null);

    const [width, setWidth] = useState<number | null>(null);

    const ref = useCallback((node: HTMLElement | null) => setEl(node), []);

    useEffect(() => {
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
        scenesInDrawer: width !== null && width <= SCENES_DRAWER_MAX,
        contextInDrawer: width !== null && width <= CONTEXT_DRAWER_MAX,
    };
}
