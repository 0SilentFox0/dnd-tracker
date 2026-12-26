import type { ChannelMasks } from '@/lib/utils/terrain/generate/world/channel-masks';
import type { Grid } from '@/lib/utils/terrain/generate/world/heightmap';
import { flowAccumulation, type Hydrology, type River, riverWidthsOf } from '@/lib/utils/terrain/generate/world/rivers';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { rasterizePath } from '@/lib/utils/terrain/paths/rasterize';
import type { TerrainPath } from '@/types/maps/terrain';

interface RiverInput {
    rivers: River[];
    hydrology: Hydrology;
    grid: Grid;
    size: { w: number; h: number };
}

/** Turns the traced cells into scene paths and clears the forest from under them. */
export function layRivers({ masks, plane }: ChannelMasks, { rivers, hydrology, grid, size }: RiverInput): TerrainPath[] {
    const maskPerCellX = masks.w / grid.w;

    const maskPerCellY = masks.h / grid.h;

    const riverMask = createMaskSet(masks.w, masks.h, 1);

    const riverW = Math.max(2, Math.max(masks.w, masks.h) / 180);

    const paths: TerrainPath[] = [];

    const flow = flowAccumulation(hydrology);

    for (const river of rivers) {
        const cells = river.cells.map((c): [number, number] => [c % grid.w, Math.floor(c / grid.w)]);

        rasterizePath(
            riverMask,
            0,
            { pts: cells.map(([cx, cy]) => [(cx + 0.5) * maskPerCellX, (cy + 0.5) * maskPerCellY]), w: riverW },
            { taper: true }
        );

        paths.push({
            kind: 'river',
            pts: cells.map(([cx, cy]) => [((cx + 0.5) / grid.w) * size.w, ((cy + 0.5) / grid.h) * size.h]),
            w: (riverW / masks.w) * size.w,
            ws: riverWidthsOf(river.cells, flow, (riverW / masks.w) * size.w),
        });
    }

    const forest = plane('forest');

    const [river] = riverMask.data;

    // the only channel of this mask, so a whole pixel can be tested at once
    new Uint32Array(river.buffer).forEach((pixel, i) => {
        if (pixel === 0) return;

        const at = i * 4;

        forest.data[at + forest.at] = Math.round(forest.data[at + forest.at] * (1 - river[at] / 255));
    });

    return paths;
}
