import { WORLD_CHANNELS, WORLD_SCALES, type WorldChannel, type WorldScale, worldSlot } from '@/lib/constants/terrain/world-channels';
import { clamp } from '@/lib/utils/common/clamp';
import { mulberry32 } from '@/lib/utils/common/rng';
import { classifyLand } from '@/lib/utils/terrain/generate/world/biomes';
import { generateClimate } from '@/lib/utils/terrain/generate/world/climate';
import { autoClouds } from '@/lib/utils/terrain/generate/world/clouds';
import { fbm, generateHeights, type Grid, SEA_LEVEL, valueNoise } from '@/lib/utils/terrain/generate/world/heightmap';
import { randomWorldParams, type WorldParams } from '@/lib/utils/terrain/generate/world/params';
import { flowAccumulation, type Hydrology, priorityFlood, type River, riverWidthsOf, traceRivers } from '@/lib/utils/terrain/generate/world/rivers';
import { placeSettlements } from '@/lib/utils/terrain/generate/world/settlements';
import { placeWorldStamps } from '@/lib/utils/terrain/generate/world/stamps';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { rasterizePath } from '@/lib/utils/terrain/paths/rasterize';
import { reliefLow } from '@/lib/utils/terrain/world/relief';
import { emptyWorldScene, worldMaskSet } from '@/lib/utils/terrain/world/scene';
import type { TerrainPath, TerrainScene, TerrainStyle } from '@/types/terrain';

export { randomWorldParams, type WorldParams } from '@/lib/utils/terrain/generate/world/params';

const GRID_LONG = 256;

const FINE_AMPLITUDE = 0.012;

const COAST_AMPLITUDE = 0.03;

const LAKE_MIN_DEPTH = 0.03;

const HILLS_GAIN = 0.8;

const HILLS_MOUNT_CUTOFF = 200;

export interface WorldDetail {
    scene: TerrainScene;
    masks: MaskSet;
    grid: Grid;
    heights: Float32Array;
    hydrology: Hydrology;
    rivers: River[];
    params: WorldParams;
}

interface Args {
    seed: number;
    size: { w: number; h: number };
    style: TerrainStyle;
    params?: WorldParams;
    extra?: Record<string, unknown>;
}

const smooth = (a: number, b: number, x: number) => {
    const t = clamp((x - a) / (b - a), 0, 1);

    return t * t * (3 - 2 * t);
};

function sampler(data: Float32Array, grid: Grid) {
    return (u: number, v: number): number => {
        const x = clamp(u * grid.w - 0.5, 0, grid.w - 1.001);

        const y = clamp(v * grid.h - 0.5, 0, grid.h - 1.001);

        const x0 = Math.floor(x);

        const y0 = Math.floor(y);

        const fx = x - x0;

        const fy = y - y0;

        const i = y0 * grid.w + x0;

        return (
            (data[i] * (1 - fx) + data[i + 1] * fx) * (1 - fy) +
            (data[i + grid.w] * (1 - fx) + data[i + grid.w + 1] * fx) * fy
        );
    };
}

function worldScaleFrom(extra: Args['extra']): WorldScale {
    const s = Number(extra?.worldScale);

    return (WORLD_SCALES as readonly number[]).includes(s) ? (s as WorldScale) : 1;
}

export function generateWorldDetail({ seed, size, style, params, extra }: Args): WorldDetail {
    const p = params ?? randomWorldParams(seed);

    const worldScale = worldScaleFrom(extra);

    const k = Math.max(size.w, size.h);

    const grid: Grid = { w: Math.max(8, Math.round((size.w / k) * GRID_LONG)), h: Math.max(8, Math.round((size.h / k) * GRID_LONG)) };

    const masks = worldMaskSet(size);

    const { heights, volcano } = generateHeights(p, grid, seed, worldScale);

    const { temperature, moisture } = generateClimate(p, grid, heights, seed);

    const hydrology = priorityFlood(heights, grid);

    const rivers = traceRivers(hydrology, heights, moisture, grid, Math.min(120, p.rivers * worldScale), mulberry32(seed + 55));

    const hAt = sampler(heights, grid);

    const tAt = sampler(temperature, grid);

    const mAt = sampler(moisture, grid);

    const vAt = sampler(volcano, grid);

    const lakeAt = sampler(hydrology.lakeDepth, grid);

    const fine = valueNoise(seed + 909);

    const coastNoise = valueNoise(seed + 919);

    const slots = Object.fromEntries(WORLD_CHANNELS.map((c) => [c, worldSlot(c)])) as Record<WorldChannel, { mask: number; channel: number }>;

    const write = (px: number, c: WorldChannel, value: number) => {
        const s = slots[c];

        masks.data[s.mask][px * 4 + s.channel] = value;
    };

    const read = (px: number, c: WorldChannel) => masks.data[slots[c].mask][px * 4 + slots[c].channel];

    const warpPx = Math.max(masks.w, masks.h) / 170;

    const warpNoise = valueNoise(seed + 1313);

    const ridgeNoise = valueNoise(seed + 77);

    const blizzardNoise = valueNoise(seed + 78);

    for (let y = 0; y < masks.h; y++) {
        for (let x = 0; x < masks.w; x++) {
            const u = (x + 0.5) / masks.w;

            const v = (y + 0.5) / masks.h;

            const px = y * masks.w + x;

            const h = hAt(u, v) + (fbm(fine, u * 60 * worldScale, v * 60 * worldScale, 2, 0.5) - 0.5) * FINE_AMPLITUDE * 2;

            const hCoast = h + (fbm(coastNoise, u * 220 * worldScale, v * 220 * worldScale, 3, 0.55) - 0.5) * COAST_AMPLITUDE * 2;

            if (hCoast <= SEA_LEVEL || lakeAt(u, v) > LAKE_MIN_DEPTH) continue;

            write(px, 'land', 255);

            const wu = u + ((fbm(warpNoise, u * 40, v * 40, 2, 0.5) - 0.5) * 2 * warpPx) / masks.w;

            const wv = v + ((fbm(warpNoise, u * 40 + 50, v * 40 + 50, 2, 0.5) - 0.5) * 2 * warpPx) / masks.h;

            const vol = vAt(wu, wv);

            switch (classifyLand(h, tAt(wu, wv), mAt(wu, wv), vol > 0.5, p)) {
                case 'desert':
                    write(px, 'desert', 255);
                    break;
                case 'badlands':
                    write(px, 'badlands', 255);
                    break;
                case 'snow':
                    write(px, 'snow', 255);
                    break;
                case 'tundra':
                    write(px, 'steppe', 255);
                    break;
                case 'forest-floor':
                    write(px, 'forest', 255);
                    break;
                case 'jungle':
                    write(px, 'jungle', 255);
                    write(px, 'forest', 200);
                    break;
                case 'swamp':
                    write(px, 'swamp', 255);
                    write(px, 'forest', 90);
                    break;
                case 'savanna':
                    write(px, 'savanna', 255);
                    break;
                case 'volcanic':
                    write(px, 'volcanic', 255);
                    write(px, 'mount', 255);
                    break;
                case 'mountain-rock':
                    write(px, 'mount', 255);
                    break;
                default:
                    break;
            }

            if (vol > 0.18 && vol <= 0.5) write(px, 'ash', 255);

            const ridge = 1 - Math.abs(fbm(ridgeNoise, u * 7 * worldScale + 40, v * 7 * worldScale + 11, 4, 0.5) - 0.5) * 2;

            const ridgeMount = 255 * smooth(SEA_LEVEL + 0.08, SEA_LEVEL + 0.18, h) * smooth(0.94, 0.99, ridge);

            write(px, 'mount', Math.round(Math.max(read(px, 'mount'), ridgeMount)));

            const snow = read(px, 'snow');

            write(px, 'blizzard', Math.round(snow * smooth(0.4, 0.6, fbm(blizzardNoise, u * 5 + 9, v * 5, 3, 0.5))));

            write(px, 'forest', Math.round(read(px, 'forest') * (1 - read(px, 'mount') / 255)));

            const mountNow = read(px, 'mount');

            if (mountNow <= HILLS_MOUNT_CUTOFF) {
                write(px, 'hills', Math.round(255 * smooth(SEA_LEVEL + 0.04, SEA_LEVEL + 0.12, h) * (1 - mountNow / 255) * HILLS_GAIN));
            }
        }
    }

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

    for (let px = 0; px < masks.w * masks.h; px++) {
        const river = riverMask.data[0][px * 4];

        if (river === 0) continue;

        write(px, 'forest', Math.round(read(px, 'forest') * (1 - river / 255)));
    }

    if (p.clouds && extra?.clouds !== false) autoClouds(masks, reliefLow(masks, worldScale), seed);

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

    return { scene, masks, grid, heights, hydrology, rivers, params: p };
}

export function generateWorld(args: Args): { scene: TerrainScene; masks: MaskSet } {
    const { scene, masks } = generateWorldDetail(args);

    return { scene, masks };
}
