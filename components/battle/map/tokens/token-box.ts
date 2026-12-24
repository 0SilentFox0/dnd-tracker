import { portraitLayout } from '../constants';

import type { GridKind } from '@/types/battle-grid';

export const tokenBoxStyle = (
    box: { cx: number; cy: number; size: number },
    mapSize: { width: number; height: number }
) => ({
    left: `${((box.cx - box.size / 2) / mapSize.width) * 100}%`,
    top: `${((box.cy - box.size / 2) / mapSize.height) * 100}%`,
    width: `${(box.size / mapSize.width) * 100}%`,
    height: `${(box.size / mapSize.height) * 100}%`,
});

export const routeFrames = (
    route: readonly { cx: number; cy: number }[] | undefined,
    { box, mapSize }: Pick<MapPlacement, 'box' | 'mapSize'>
) =>
    route && route.length > 1
        ? route.map((c) => {
              const { left, top } = tokenBoxStyle({ ...box, ...c }, mapSize);

              return { left, top };
          })
        : null;

export interface MapPlacement {
    grid: GridKind;
    route?: { cx: number; cy: number }[];
    box: { cx: number; cy: number; size: number };
    cells?: number;
    mapSize: { width: number; height: number };
    pxPerUnit: number;
    dimmed?: boolean;
    hovered?: boolean;
}

export const tokenBoxPx = (placement: MapPlacement) =>
    placement.box.size * placement.pxPerUnit;

/** Below this many screen pixels a token has no room for its HP line. */
export const MIN_LINE_BOX_PX = 20;

export const tokenPortraitPx = (placement: MapPlacement, phone: boolean) =>
    Math.max(
        12,
        Math.round(
            tokenBoxPx(placement) *
                portraitLayout(placement.cells ?? 1, phone).share
        )
    );
