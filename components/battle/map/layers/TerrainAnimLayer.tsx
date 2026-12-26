'use client';

import { memo } from 'react';

import { AnimatedFloorCanvas } from '../art/AnimatedFloorCanvas';

import { useFogQuality } from '@/lib/hooks/common';
import { useTerrainAnim } from '@/lib/hooks/terrain/useTerrainAnim';
import { gridOf, mapPixelSize } from '@/lib/utils/battle/grid';
import { showsBaked } from '@/lib/utils/battle/map-art/bake-size';
import { floorAnimationMode } from '@/lib/utils/canvas/map-art/animated-cells';
import type { BattleMapConfig } from '@/types/battle/grid';

const noop = () => {};

interface Props {
    map: Pick<
        BattleMapConfig,
        | 'cols'
        | 'rows'
        | 'gridType'
        | 'backgroundCols'
        | 'backgroundRows'
        | 'gridOffset'
        | 'artBaked'
        | 'terrainAnimUrl'
    >;
    cellPx: number;
}

/** Animated water/lava over a baked terrain background; reduced motion and weak devices get one still frame or nothing. */
export const TerrainAnimLayer = memo(function TerrainAnimLayer({ map, cellPx }: Props) {
    const anim = useTerrainAnim(showsBaked(map) ? map.terrainAnimUrl : null);

    const quality = useFogQuality();

    if (!anim) return null;

    const mode = floorAnimationMode(quality, anim.groups.length > 0);

    if (mode === 'static') return null;

    return (
        <AnimatedFloorCanvas
            map={map}
            groups={anim.groups}
            assets={anim.assets}
            mode={mode}
            css={mapPixelSize(map, cellPx, gridOf(map))}
            onLive={noop}
        />
    );
});
