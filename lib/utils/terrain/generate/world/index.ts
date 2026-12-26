import { WORLD_SCALES, type WorldScale } from '@/lib/constants/terrain/world-channels';
import { atOnce } from '@/lib/utils/common/async/in-slices';
import { mulberry32 } from '@/lib/utils/common/rng';
import { channelMasks } from '@/lib/utils/terrain/generate/world/channel-masks';
import { generateClimate } from '@/lib/utils/terrain/generate/world/climate';
import { autoClouds } from '@/lib/utils/terrain/generate/world/clouds';
import { generateHeights, type Grid } from '@/lib/utils/terrain/generate/world/heightmap';
import { paintLand } from '@/lib/utils/terrain/generate/world/land';
import { randomWorldParams, type WorldParams } from '@/lib/utils/terrain/generate/world/params';
import { layRivers } from '@/lib/utils/terrain/generate/world/river-paths';
import { type Hydrology, priorityFlood, type River, traceRivers } from '@/lib/utils/terrain/generate/world/rivers';
import { placeSettlements } from '@/lib/utils/terrain/generate/world/settlements';
import { placeWorldStamps } from '@/lib/utils/terrain/generate/world/stamps';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { type BlurredChannel, createBlurMemo } from '@/lib/utils/terrain/world/blur';
import { reliefLow } from '@/lib/utils/terrain/world/relief';
import { emptyWorldScene, worldMaskSet } from '@/lib/utils/terrain/world/scene';
import type { TerrainScene, TerrainStyle } from '@/types/maps/terrain';

export { randomWorldParams, type WorldParams } from '@/lib/utils/terrain/generate/world/params';

const GRID_LONG = 256;

export interface WorldDetail {
    scene: TerrainScene;
    masks: MaskSet;
    grid: Grid;
    heights: Float32Array;
    hydrology: Hydrology;
    rivers: River[];
    params: WorldParams;
    /** Fields of the finished masks; the scatter needs some that the generator made already. */
    blurred: BlurredChannel;
}

interface Args {
    seed: number;
    size: { w: number; h: number };
    style: TerrainStyle;
    params?: WorldParams;
    extra?: Record<string, unknown>;
}

function worldScaleFrom(extra: Args['extra']): WorldScale {
    const s = Number(extra?.worldScale);

    return (WORLD_SCALES as readonly number[]).includes(s) ? (s as WorldScale) : 1;
}

/** The whole generator; it yields between its parts so that a page without workers can run it in slices. */
export function* worldSteps({ seed, size, style, params, extra }: Args): Generator<void, WorldDetail> {
    const p = params ?? randomWorldParams(seed);

    const worldScale = worldScaleFrom(extra);

    const k = Math.max(size.w, size.h);

    const grid: Grid = { w: Math.max(8, Math.round((size.w / k) * GRID_LONG)), h: Math.max(8, Math.round((size.h / k) * GRID_LONG)) };

    const masks = worldMaskSet(size);

    const { heights, volcano } = generateHeights(p, grid, seed, worldScale);

    yield;

    const { temperature, moisture } = generateClimate(p, grid, heights, seed);

    const hydrology = priorityFlood(heights, grid);

    const rivers = traceRivers(hydrology, heights, moisture, grid, Math.min(120, p.rivers * worldScale), mulberry32(seed + 55));

    const channels = channelMasks(masks);

    yield* paintLand(channels, { heights, volcano, temperature, moisture, lakeDepth: hydrology.lakeDepth }, { grid, seed, params: p, worldScale });

    const paths = layRivers(channels, { rivers, hydrology, grid, size });

    yield;

    const blurred = createBlurMemo(masks, null);

    if (p.clouds && extra?.clouds !== false) {
        const relief = reliefLow(masks, worldScale, blurred);

        yield;
        autoClouds(masks, relief, seed);
        yield;
    }

    const scene = emptyWorldScene(size, style, seed);

    if (worldScale > 1) scene.worldScale = worldScale;

    scene.paths = paths;
    scene.stamps = placeWorldStamps({
        params: p,
        grid,
        size,
        style,
        seed,
        heights,
        temperature,
        moisture,
        volcano,
        lakeDepth: hydrology.lakeDepth,
    });

    if (p.settlements !== false && extra?.settlements !== false) {
        const riverCells = new Uint8Array(grid.w * grid.h);

        for (const river of rivers) for (const c of river.cells) riverCells[c] = 1;

        scene.stamps.push(
            ...placeSettlements({ grid, rivers: riverCells, size, style, seed, worldScale, masks, existing: scene.stamps }),
        );
    }

    return { scene, masks, grid, heights, hydrology, rivers, params: p, blurred };
}

export const generateWorldDetail = (args: Args): WorldDetail => atOnce(worldSteps(args));

export function generateWorld(args: Args): { scene: TerrainScene; masks: MaskSet } {
    const { scene, masks } = generateWorldDetail(args);

    return { scene, masks };
}
