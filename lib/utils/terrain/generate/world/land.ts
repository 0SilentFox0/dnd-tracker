import type { WorldChannel, WorldScale } from '@/lib/constants/terrain/world-channels';
import { bilerp } from '@/lib/utils/common/bilerp';
import { clamp } from '@/lib/utils/common/clamp';
import { smoothstep } from '@/lib/utils/common/easing';
import { classifyLand } from '@/lib/utils/terrain/generate/world/biomes';
import type { ChannelMasks, ChannelPlane } from '@/lib/utils/terrain/generate/world/channel-masks';
import { type Grid, SEA_LEVEL } from '@/lib/utils/terrain/generate/world/heightmap';
import { rowNoise } from '@/lib/utils/terrain/generate/world/noise';
import type { WorldParams } from '@/lib/utils/terrain/generate/world/params';
import type { MaterialId } from '@/types/terrain';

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

function locate(at: GridPoint, grid: Grid, u: number, v: number): void {
    const x = clamp(u * grid.w - 0.5, 0, grid.w - 1.001);

    const y = clamp(v * grid.h - 0.5, 0, grid.h - 1.001);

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
function landNoises(seed: number) {
    return {
        fine: rowNoise(seed + 909, 2, 0.5),
        coast: rowNoise(seed + 919, 3, 0.55),
        warpX: rowNoise(seed + 1313, 2, 0.5),
        warpY: rowNoise(seed + 1313, 2, 0.5),
        ridge: rowNoise(seed + 77, 4, 0.5),
        blizzard: rowNoise(seed + 78, 3, 0.5),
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

    const noise = landNoises(seed);

    const warpPx = Math.max(masks.w, masks.h) / 170;

    // a blend of four corners may round to a hair above the highest of them
    const cells = cellFlags(fields, grid, SEA_LEVEL - COAST_REACH - 1e-6);

    const here: GridPoint = { i: 0, tx: 0, ty: 0 };

    const warped: GridPoint = { i: 0, tx: 0, ty: 0 };

    for (let y = 0; y < masks.h; y++) {
        if (y % ROWS_PER_STEP === 0) yield;

        const v = (y + 0.5) / masks.h;

        noise.fine.row(v * 60 * worldScale);
        noise.coast.row(v * 220 * worldScale);
        noise.warpX.row(v * 40);
        noise.warpY.row(v * 40 + 50);
        noise.ridge.row(v * 7 * worldScale + 11);
        noise.blizzard.row(v * 5);

        for (let x = 0; x < masks.w; x++) {
            const u = (x + 0.5) / masks.w;

            locate(here, grid, u, v);

            if (cells.sea[here.i]) continue;

            const coarse = sample(fields.heights, grid, here);

            if (coarse < SEA_LEVEL - COAST_REACH) continue;

            if (cells.lake[here.i] && sample(fields.lakeDepth, grid, here) > LAKE_MIN_DEPTH) continue;

            const h = coarse + (noise.fine.at(u * 60 * worldScale) - 0.5) * FINE_AMPLITUDE * 2;

            if (coarse < SEA_LEVEL + COAST_REACH && h + (noise.coast.at(u * 220 * worldScale) - 0.5) * COAST_AMPLITUDE * 2 <= SEA_LEVEL) continue;

            const px = (y * masks.w + x) * 4;

            land.data[px + land.at] = 255;

            const wu = u + ((noise.warpX.at(u * 40) - 0.5) * 2 * warpPx) / masks.w;

            const wv = v + ((noise.warpY.at(u * 40 + 50) - 0.5) * 2 * warpPx) / masks.h;

            locate(warped, grid, wu, wv);

            const vol = sample(fields.volcano, grid, warped);

            const biome = classifyLand(h, sample(fields.temperature, grid, warped), sample(fields.moisture, grid, warped), vol > 0.5, params);

            const painted = biomes[biome];

            if (painted) for (const { plane: to, value } of painted) to.data[px + to.at] = value;

            if (vol > 0.18 && vol <= 0.5) ash.data[px + ash.at] = 255;

            if (h > SEA_LEVEL + 0.08) {
                const ridge = 1 - Math.abs(noise.ridge.at(u * 7 * worldScale + 40) - 0.5) * 2;

                const ridgeMount = 255 * smoothstep(SEA_LEVEL + 0.08, SEA_LEVEL + 0.18, h) * smoothstep(0.94, 0.99, ridge);

                mount.data[px + mount.at] = Math.round(Math.max(mount.data[px + mount.at], ridgeMount));
            }

            const snowNow = snow.data[px + snow.at];

            if (snowNow > 0) blizzard.data[px + blizzard.at] = Math.round(snowNow * smoothstep(0.4, 0.6, noise.blizzard.at(u * 5 + 9)));

            const mountNow = mount.data[px + mount.at];

            if (mountNow > 0) forest.data[px + forest.at] = Math.round(forest.data[px + forest.at] * (1 - mountNow / 255));

            if (mountNow <= HILLS_MOUNT_CUTOFF) {
                hills.data[px + hills.at] = Math.round(255 * smoothstep(SEA_LEVEL + 0.04, SEA_LEVEL + 0.12, h) * (1 - mountNow / 255) * HILLS_GAIN);
            }
        }
    }
}
