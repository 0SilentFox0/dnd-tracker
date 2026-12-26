'use client';

import { useMemo } from 'react';

import { useUiLayout } from '@/lib/hooks/battle-interface';
import { useElementSize } from '@/lib/hooks/common/measure/useElementSize';
import type { HudViewer } from '@/lib/utils/common/hud-layout';
import { worldGridFor, type WorldOpen } from '@/lib/utils/world/hud-layout/screen';

/** `grid` null = the screen without a layout */
export function useWorldHudGrid({
    campaignId,
    viewer,
    active,
    open,
}: {
    campaignId: string;
    viewer: HudViewer;
    /** desktop only */
    active: boolean;
    open: WorldOpen;
}) {
    const blocks = useUiLayout(campaignId).layout?.world?.blocks;

    const enabled = active && !!blocks;

    const { ref: areaRef, size } = useElementSize<HTMLDivElement>({ enabled });

    // an element ending where the floating call begins: CSS alone knows its height
    const probe = useElementSize<HTMLDivElement>({ enabled });

    const dockH = probe.size.height
        ? Math.max(0, size.height - probe.size.height)
        : 0;

    const { lists, places, work, filters } = open;

    const grid = useMemo(
        () =>
            active && blocks && size.width > 0
                ? worldGridFor(
                      blocks,
                      viewer,
                      { w: size.width, h: size.height },
                      { lists, places, work, filters },
                      dockH
                  )
                : null,
        [
            active,
            blocks,
            viewer,
            size.width,
            size.height,
            lists,
            places,
            work,
            filters,
            dockH,
        ]
    );

    return { areaRef, probeRef: enabled ? probe.ref : null, grid };
}
