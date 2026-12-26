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

    const { ref: areaRef, size } = useElementSize<HTMLDivElement>({
        enabled: active && !!blocks,
    });

    const { lists, work, filters } = open;

    const grid = useMemo(
        () =>
            active && blocks && size.width > 0
                ? worldGridFor(
                      blocks,
                      viewer,
                      { w: size.width, h: size.height },
                      { lists, work, filters }
                  )
                : null,
        [active, blocks, viewer, size.width, size.height, lists, work, filters]
    );

    return { areaRef, grid };
}
