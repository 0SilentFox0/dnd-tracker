'use client';

import { useCallback, useMemo, useRef } from 'react';

import { useDmToolsLayout } from '@/lib/hooks/battle/dm/useDmToolsLayout';
import { useSceneDrawers } from '@/lib/hooks/battle/scene/useSceneDrawers';

export function useDesktopHud(
    log: Parameters<typeof useSceneDrawers>[0],
    reserveCount: number,
    dmActive: boolean
) {
    const rootRef = useRef<HTMLDivElement>(null);

    const observeHeight = useCallback(
        (cssVar: string) => (el: HTMLDivElement | null) => {
            if (!el || typeof ResizeObserver === 'undefined') return;

            const ro = new ResizeObserver(() =>
                rootRef.current?.style.setProperty(
                    cssVar,
                    `${el.offsetHeight}px`
                )
            );

            ro.observe(el);

            return () => ro.disconnect();
        },
        []
    );

    const bindColumn = useMemo(
        () => observeHeight('--hud-dock-h'),
        [observeHeight]
    );

    const drawers = useSceneDrawers(log);

    const { active } = drawers;

    const sideOpen =
        active !== null && !(active === 'reserve' && reserveCount === 0);

    const { drawerOpen } = useDmToolsLayout();

    const hudSideOpen = sideOpen || (dmActive && drawerOpen);

    return { rootRef, bindColumn, drawers, sideOpen, hudSideOpen };
}
