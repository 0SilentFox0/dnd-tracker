import { clamp } from '@/lib/utils/common/clamp';
import { mulberry32 } from '@/lib/utils/common/rng';
import { classifyLand, slotOf, WORLD_ORDER } from '@/lib/utils/terrain/generate/world/biomes';
import { generateClimate } from '@/lib/utils/terrain/generate/world/climate';
import { fbm, generateHeights, type Grid, SEA_LEVEL, valueNoise } from '@/lib/utils/terrain/generate/world/heightmap';
import { randomWorldParams, type WorldParams } from '@/lib/utils/terrain/generate/world/params';
import { type Hydrology, priorityFlood, type River, traceRivers } from '@/lib/utils/terrain/generate/world/rivers';
import { SEA, softenBiomes } from '@/lib/utils/terrain/generate/world/soften';
import { placeWorldStamps, WORLD_STAMP_TYPES } from '@/lib/utils/terrain/generate/world/stamps';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { rasterizePath } from '@/lib/utils/terrain/paths/rasterize';
import { emptyScene } from '@/lib/utils/terrain/scene';
import type { TerrainPath, TerrainScene, TerrainStyle } from '@/types/terrain';

export { randomWorldParams, type WorldParams } from '@/lib/utils/terrain/generate/world/params';

const GRID_LONG = 256;

const MASK_LONG = 1024;

const SHALLOW_FROM = 0.42;

const FINE_AMPLITUDE = 0.012;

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

export function generateWorldDetail({ seed, size, style, params }: Args): WorldDetail {
    const p = params ?? randomWorldParams(seed);

    const k = Math.max(size.w, size.h);

    const grid: Grid = { w: Math.max(8, Math.round((size.w / k) * GRID_LONG)), h: Math.max(8, Math.round((size.h / k) * GRID_LONG)) };

    const mk = Math.min(1, MASK_LONG / k);

    const masks = createMaskSet(Math.max(1, Math.round(size.w * mk)), Math.max(1, Math.round(size.h * mk)), Math.ceil(WORLD_ORDER.length / 4));

    const { heights, volcano } = generateHeights(p, grid, seed);

    const { temperature, moisture } = generateClimate(p, grid, heights, seed);

    const hydrology = priorityFlood(heights, grid);

    const rivers = traceRivers(hydrology, heights, moisture, grid, p.rivers, mulberry32(seed + 55));

    const hAt = sampler(heights, grid);

    const tAt = sampler(temperature, grid);

    const mAt = sampler(moisture, grid);

    const vAt = sampler(volcano, grid);

    const lakeAt = sampler(hydrology.lakeDepth, grid);

    const fine = valueNoise(seed + 909);

    const write = (px: number, slot: number, value: number) => {
        masks.data[slot >> 2][px * 4 + (slot & 3)] = value;
    };

    const shallow = slotOf('sea-shallow');

    const lake = slotOf('lake');

    const biome = new Uint8Array(masks.w * masks.h).fill(SEA);

    const warpPx = Math.max(masks.w, masks.h) / 170;

    const warpNoise = valueNoise(seed + 1313);

    for (let y = 0; y < masks.h; y++) {
        for (let x = 0; x < masks.w; x++) {
            const u = (x + 0.5) / masks.w;

            const v = (y + 0.5) / masks.h;

            const px = y * masks.w + x;

            const h = hAt(u, v) + (fbm(fine, u * 60, v * 60, 2, 0.5) - 0.5) * FINE_AMPLITUDE * 2;

            if (h <= SEA_LEVEL) {
                write(px, shallow, Math.round(255 * smooth(SHALLOW_FROM, SEA_LEVEL - 0.01, h)));
                continue;
            }

            const wu = u + ((fbm(warpNoise, u * 40, v * 40, 2, 0.5) - 0.5) * 2 * warpPx) / masks.w;

            const wv = v + ((fbm(warpNoise, u * 40 + 50, v * 40 + 50, 2, 0.5) - 0.5) * 2 * warpPx) / masks.h;

            biome[px] = slotOf(classifyLand(h, tAt(wu, wv), mAt(wu, wv), vAt(wu, wv) > 0.5, p));

            const depth = lakeAt(u, v);

            if (depth > 0.008) write(px, lake, Math.round(255 * smooth(0.008, 0.014, depth)));
        }
    }

    softenBiomes(
        biome,
        masks,
        WORLD_ORDER.map((_, i) => i).filter((i) => i !== shallow && i !== lake),
        Math.max(2, Math.round(Math.max(masks.w, masks.h) / 256))
    );

    const maskPerCellX = masks.w / grid.w;

    const maskPerCellY = masks.h / grid.h;

    const long = Math.max(masks.w, masks.h);

    const riverW = Math.max(2, long / 180);

    const paths: TerrainPath[] = [];

    for (const river of rivers) {
        const cells = river.cells.map((c): [number, number] => [c % grid.w, Math.floor(c / grid.w)]);

        rasterizePath(
            masks,
            lake,
            { pts: cells.map(([cx, cy]) => [(cx + 0.5) * maskPerCellX, (cy + 0.5) * maskPerCellY]), w: riverW },
            { taper: true }
        );

        paths.push({
            kind: 'river',
            pts: cells.map(([cx, cy]) => [((cx + 0.5) / grid.w) * size.w, ((cy + 0.5) / grid.h) * size.h]),
            w: (riverW / masks.w) * size.w,
        });
    }

    const scene = emptyScene('world', size, style, seed, 'ocean');

    scene.materials = [...WORLD_ORDER];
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

    return { scene, masks, grid, heights, hydrology, rivers, params: p };
}

export function generateWorld(args: Args): { scene: TerrainScene; masks: MaskSet } {
    const { scene, masks } = generateWorldDetail(args);

    return { scene, masks };
}

const norm = (v: number, max: number) => Math.min(1, v / max);

export function structuralMetrics(scene: TerrainScene, masks: MaskSet): number[] {
    const stride = 4;

    const gw = Math.floor(masks.w / stride);

    const gh = Math.floor(masks.h / stride);

    const fractions = new Array<number>(scene.materials.length).fill(0);

    const land = new Uint8Array(gw * gh);

    const water = [slotOf('sea-shallow'), slotOf('lake')];

    for (let gy = 0; gy < gh; gy++) {
        for (let gx = 0; gx < gw; gx++) {
            const px = gy * stride * masks.w + gx * stride;

            let isLand = false;

            scene.materials.forEach((_, i) => {
                if (masks.data[i >> 2][px * 4 + (i & 3)] >= 128) {
                    fractions[i]++;

                    if (!water.includes(i)) isLand = true;
                }
            });

            land[gy * gw + gx] = isLand ? 1 : 0;
        }
    }

    const cells = gw * gh;

    let coast = 0;

    let landCells = 0;

    let components = 0;

    const seen = new Uint8Array(cells);

    for (let i = 0; i < cells; i++) {
        if (!land[i]) continue;

        landCells++;

        const x = i % gw;

        const y = (i - x) / gw;

        if (
            [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
                const nx = x + dx;

                const ny = y + dy;

                return nx >= 0 && ny >= 0 && nx < gw && ny < gh && !land[ny * gw + nx];
            })
        ) {
            coast++;
        }

        if (seen[i]) continue;

        let area = 0;

        const stack = [i];

        seen[i] = 1;

        while (stack.length > 0) {
            const c = stack.pop() as number;

            const cx = c % gw;

            const cy = (c - cx) / gw;

            area++;

            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const nx = cx + dx;

                const ny = cy + dy;

                const ni = ny * gw + nx;

                if (nx >= 0 && ny >= 0 && nx < gw && ny < gh && land[ni] && !seen[ni]) {
                    seen[ni] = 1;
                    stack.push(ni);
                }
            }
        }

        if (area >= 4) components++;
    }

    const rivers = scene.paths.filter((path) => path.kind === 'river');

    const length = rivers.reduce(
        (sum, r) => sum + r.pts.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - r.pts[i][0], q[1] - r.pts[i][1]), 0),
        0
    );

    return [
        ...fractions.map((f) => f / cells),
        ...WORLD_STAMP_TYPES.map((t) => norm(scene.stamps.filter((s) => s.t === t).length, 600)),
        norm(rivers.length, 30),
        norm(length, (scene.size.w + scene.size.h) * 3),
        norm(components, 8),
        landCells > 0 ? coast / landCells : 0,
    ];
}
