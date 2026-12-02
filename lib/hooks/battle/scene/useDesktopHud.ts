'use client';

import { useCallback, useRef } from 'react';

import { useDmToolsLayout } from '@/lib/hooks/battle/dm/useDmToolsLayout';
import { useSceneDrawers } from '@/lib/hooks/battle/scene/useSceneDrawers';

export function useDesktopHud(
    log: Parameters<typeof useSceneDrawers>[0],
    reserveCount: number,
    dmActive: boolean
) {
    const rootRef = useRef<HTMLDivElement>(null);

    const bindColumn = useCallback((el: HTMLDivElement | null) => {
        if (!el || typeof ResizeObserver === 'undefined') return;

        const ro = new ResizeObserver(() =>
            rootRef.current?.style.setProperty(
                '--hud-dock-h',
                `${el.offsetHeight}px`
            )
        );

        ro.observe(el);

        return () => ro.disconnect();
    }, []);

    const drawers = useSceneDrawers(log);

    const { active } = drawers;

    const sideOpen =
        active !== null && !(active === 'reserve' && reserveCount === 0);

    const { drawerOpen } = useDmToolsLayout();

    const hudSideOpen = sideOpen || (dmActive && drawerOpen);

    return { rootRef, bindColumn, drawers, sideOpen, hudSideOpen };
}
