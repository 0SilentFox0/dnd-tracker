import type { WorldChannel, WorldScale } from '@/lib/constants/terrain/world-channels';
import { clamp } from '@/lib/utils/common/clamp';
import { bilerp } from '@/lib/utils/common/geometry/bilerp';
import { smoothstep } from '@/lib/utils/common/geometry/easing';
import { classifyLand } from '@/lib/utils/terrain/generate/world/biomes';
import type { ChannelMasks, ChannelPlane } from '@/lib/utils/terrain/generate/world/channel-masks';
import { type Grid, SEA_LEVEL } from '@/lib/utils/terrain/generate/world/heightmap';
import { columnNoise, columnsOf } from '@/lib/utils/terrain/generate/world/noise';
import type { WorldParams } from '@/lib/utils/terrain/generate/world/params';
import type { MaterialId } from '@/types/maps/terrain';

const FINE_AMPLITUDE = 0.012;

const COAST_AMPLITUDE = 0.03;

const LAKE_MIN_DEPTH = 0.03;

const HILLS_GAIN = 0.8;

const HILLS_MOUNT_CUTOFF = 200;

const BIOME_CHANNELS: Partial<Record<MaterialId, readonly (readonly [WorldChannel, number])[]>> = {
    desert: [['desert', 255]],
    badlands: [['badlands', 255]],
    snow: [['snow', 255]],
    tundra: [['steppe', 255]],
    'forest-floor': [['forest', 255]],
    jungle: [['jungle', 255], ['forest', 200]],
    swamp: [['swamp', 255], ['forest', 90]],
    savanna: [['savanna', 255]],
    volcanic: [['volcanic', 255], ['mount', 255]],
    'mountain-rock': [['mount', 255]],
};

/** What the generator worked out on its coarse grid. */
export interface LandFields {
    heights: Float32Array;
    volcano: Float32Array;
    temperature: Float32Array;
    moisture: Float32Array;
    lakeDepth: Float32Array;
}

interface LandOptions {
    grid: Grid;
    seed: number;
    params: WorldParams;
    worldScale: WorldScale;
}

/** A point of the coarse grid: the cell and the place in it, shared by every field sampled there. */
interface GridPoint {
    i: number;
    tx: number;
    ty: number;
}

const along = (share: number, cells: number): number => clamp(share * cells - 0.5, 0, cells - 1.001);

function locate(at: GridPoint, grid: Grid, u: number, v: number): void {
    const x = along(u, grid.w);

    const y = along(v, grid.h);

    const x0 = Math.floor(x);

    const y0 = Math.floor(y);

    at.i = y0 * grid.w + x0;
    at.tx = x - x0;
    at.ty = y - y0;
}

const sample = (data: Float32Array, { w }: Grid, { i, tx, ty }: GridPoint): number =>
    bilerp(data[i], data[i + 1], data[i + w], data[i + w + 1], tx, ty);

/** Whether a grid cell holds open sea only, or a lake too shallow to matter: most points need no more than that. */
function cellFlags({ heights, lakeDepth }: LandFields, { w }: Grid, seaBelow: number) {
    const any = (data: Float32Array, i: number, over: number) =>
        !(data[i] < over && data[i + 1] < over && data[i + w] < over && data[i + w + 1] < over);

    const sea = new Uint8Array(heights.length);

    const lake = new Uint8Array(heights.length);

    for (let i = 0; i + w + 1 < heights.length; i++) {
        sea[i] = any(heights, i, seaBelow) ? 0 : 1;
        lake[i] = any(lakeDepth, i, LAKE_MIN_DEPTH) ? 1 : 0;
    }

    return { sea, lake };
}

/** Noise of the land; each keeps the row it stands on. */
function landNoises(seed: number, w: number, worldScale: WorldScale) {
    const noise = (salt: number, octaves: number, persistence: number, at: (u: number) => number) =>
        columnNoise(seed + salt, { octaves, persistence }, columnsOf(w, (x) => at((x + 0.5) / w)));

    return {
        fine: noise(909, 2, 0.5, (u) => u * 60 * worldScale),
        coast: noise(919, 3, 0.55, (u) => u * 220 * worldScale),
        warpX: noise(1313, 2, 0.5, (u) => u * 40),
        warpY: noise(1313, 2, 0.5, (u) => u * 40 + 50),
        ridge: noise(77, 4, 0.5, (u) => u * 7 * worldScale + 40),
        blizzard: noise(78, 3, 0.5, (u) => u * 5 + 9),
    };
}

const ROWS_PER_STEP = 16;

/** What the fine and the coast noise can move a height by, with room for rounding: farther from the sea level the coast is certain. */
const COAST_REACH = FINE_AMPLITUDE + COAST_AMPLITUDE + 1e-6;

/** Paints the coast, the biomes, the mountains and the hills; yields every few rows. */
export function* paintLand({ masks, plane }: ChannelMasks, fields: LandFields, { grid, seed, params, worldScale }: LandOptions): Generator<void, void> {
    const land = plane('land');

    const mount = plane('mount');

    const snow = plane('snow');

    const forest = plane('forest');

    const blizzard = plane('blizzard');

    const hills = plane('hills');

    const ash = plane('ash');

    const biomes = Object.fromEntries(
        Object.entries(BIOME_CHANNELS).map(([id, list = []]) => [id, list.map(([channel, value]) => ({ plane: plane(channel), value }))])
    ) as Partial<Record<MaterialId, { plane: ChannelPlane; value: number }[]>>;

    const noise = landNoises(seed, masks.w, worldScale);

    const warpPx = Math.max(masks.w, masks.h) / 170;

    // a blend of four corners may round to a hair above the highest of them
    const cells = cellFlags(fields, grid, SEA_LEVEL - COAST_REACH - 1e-6);

    /** Places of the columns on the coarse grid. */
    const gridX = columnsOf(masks.w, (x) => along((x + 0.5) / masks.w, grid.w));

    const here: GridPoint = { i: 0, tx: 0, ty: 0 };

    const warped: GridPoint = { i: 0, tx: 0, ty: 0 };

    for (let y = 0; y < masks.h; y++) {
        if (y % ROWS_PER_STEP === 0) yield;

        const v = (y + 0.5) / masks.h;

        const gridY = along(v, grid.h);

        const gridRow = Math.floor(gridY) * grid.w;

        here.ty = gridY - Math.floor(gridY);
        noise.fine.row(v * 60 * worldScale);
        noise.coast.row(v * 220 * worldScale);
        noise.warpX.row(v * 40);
        noise.warpY.row(v * 40 + 50);
        noise.ridge.row(v * 7 * worldScale + 11);
        noise.blizzard.row(v * 5);

        for (let x = 0; x < masks.w; x++) {
            const cell = Math.floor(gridX[x]);

            here.i = gridRow + cell;

            if (cells.sea[here.i]) continue;

            here.tx = gridX[x] - cell;

            const coarse = sample(fields.heights, grid, here);

            if (coarse < SEA_LEVEL - COAST_REACH) continue;

            if (cells.lake[here.i] && sample(fields.lakeDepth, grid, here) > LAKE_MIN_DEPTH) continue;

            const h = coarse + (noise.fine.at(x) - 0.5) * FINE_AMPLITUDE * 2;

            if (coarse < SEA_LEVEL + COAST_REACH && h + (noise.coast.at(x) - 0.5) * COAST_AMPLITUDE * 2 <= SEA_LEVEL) continue;

            const px = (y * masks.w + x) * 4;

            land.data[px + land.at] = 255;

            const wu = (x + 0.5) / masks.w + ((noise.warpX.at(x) - 0.5) * 2 * warpPx) / masks.w;

            const wv = v + ((noise.warpY.at(x) - 0.5) * 2 * warpPx) / masks.h;

            locate(warped, grid, wu, wv);

            const vol = sample(fields.volcano, grid, warped);

            const biome = classifyLand(h, sample(fields.temperature, grid, warped), sample(fields.moisture, grid, warped), vol > 0.5, params);

            const painted = biomes[biome];

            if (painted) for (const { plane: to, value } of painted) to.data[px + to.at] = value;

            if (vol > 0.18 && vol <= 0.5) ash.data[px + ash.at] = 255;

            if (h > SEA_LEVEL + 0.08) {
                const ridge = 1 - Math.abs(noise.ridge.at(x) - 0.5) * 2;

                const ridgeMount = 255 * smoothstep(SEA_LEVEL + 0.08, SEA_LEVEL + 0.18, h) * smoothstep(0.94, 0.99, ridge);

                mount.data[px + mount.at] = Math.round(Math.max(mount.data[px + mount.at], ridgeMount));
            }

            const snowNow = snow.data[px + snow.at];

            if (snowNow > 0) blizzard.data[px + blizzard.at] = Math.round(snowNow * smoothstep(0.4, 0.6, noise.blizzard.at(x)));

            const mountNow = mount.data[px + mount.at];

            if (mountNow > 0) forest.data[px + forest.at] = Math.round(forest.data[px + forest.at] * (1 - mountNow / 255));

            if (mountNow <= HILLS_MOUNT_CUTOFF) {
                hills.data[px + hills.at] = Math.round(255 * smoothstep(SEA_LEVEL + 0.04, SEA_LEVEL + 0.12, h) * (1 - mountNow / 255) * HILLS_GAIN);
            }
        }
    }
}
