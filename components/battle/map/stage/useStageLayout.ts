import { type RefObject, useMemo } from 'react';

import type { BattleMapLook } from '../battle-map-types';
import type { MapStageLayout } from '../map-stage-types';
import type { BattleMapFrame } from '../useBattleMapFrame';

import { useGridWindow } from '@/lib/hooks/battle';
import { gridOf, mapSize } from '@/lib/utils/battle/grid';
import type { BattleMapConfig } from '@/types/battle-grid';

interface Params {
    map: BattleMapConfig;
    view: BattleMapFrame;
    camera: { zoom: number; offset: { x: number; y: number } };
    svgRef: RefObject<SVGSVGElement | null>;
    viewportRef: RefObject<HTMLElement | null>;
    phone: boolean;
    tiles: BattleMapLook['tiles'];
}

/** Where the stage sits and which cells of it are on screen; stable between camera frames that show the same cells. */
export function useStageLayout({
    map,
    view: { win, pxPerUnit, detail, renderedFit },
    camera: { zoom, offset },
    svgRef,
    viewportRef,
    phone,
    tiles,
}: Params): MapStageLayout {
    const { cols, rows } = map;

    const { rotated } = renderedFit;

    const grid = gridOf(map);

    const size = useMemo(
        () => mapSize({ cols, rows }, grid),
        [cols, rows, grid]
    );

    const gridWindow = useGridWindow({
        svgRef,
        viewportRef,
        deps: { zoom, offset, size, pxPerUnit, cells: { cols, rows }, grid },
    });

    return useMemo(
        () => ({
            win,
            size,
            pxPerUnit,
            detail,
            rotated,
            phone,
            window: gridWindow,
            tiles,
        }),
        [win, size, pxPerUnit, detail, rotated, phone, gridWindow, tiles]
    );
}
