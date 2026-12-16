'use client';

import { useCallback, useRef } from 'react';

import { useHudBlock } from '@/lib/hooks/battle/scene/useHudVisibility';
import { useSceneDrawers } from '@/lib/hooks/battle/scene/useSceneDrawers';

const SIDE_SHEET_W = 340;

const DM_PANEL_W = 392;

export const DM_STRIP_W = 264;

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

    const dm = useHudBlock('dm');

    const sideWidth = sideOpen
        ? SIDE_SHEET_W
        : dmActive && !dm.allHidden
          ? dm.collapsed
              ? DM_STRIP_W
              : DM_PANEL_W
          : 0;

    return { rootRef, bindColumn, drawers, sideOpen, sideWidth };
}
