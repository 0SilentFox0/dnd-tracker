import { stampVariants } from '@/lib/constants/terrain/stamps';
import { mulberry32 } from '@/lib/utils/common/rng';
import { classifyLand } from '@/lib/utils/terrain/generate/world/biomes';
import { type Grid, SEA_LEVEL } from '@/lib/utils/terrain/generate/world/heightmap';
import type { WorldParams } from '@/lib/utils/terrain/generate/world/params';
import { scatterStamps } from '@/lib/utils/terrain/stamps';
import type { TerrainStamp, TerrainStyle } from '@/types/terrain';

export const WORLD_STAMP_TYPES = ['mountain', 'mountain-snow', 'tree', 'pine', 'palm', 'volcano'] as const;

const COLD_FOREST = 0.34;

const MAX_STAMPS = 1500;

interface Input {
    params: WorldParams;
    grid: Grid;
    size: { w: number; h: number };
    style: TerrainStyle;
    seed: number;
    heights: Float32Array;
    temperature: Float32Array;
    moisture: Float32Array;
    volcano: Float32Array;
    lakeDepth: Float32Array;
}

/** Catalog footprints are fractions of the scene width, so scatter runs in width-normalized coordinates. One jittered-grid pass: stamps come from `scatterStamps` when the catalog has the type, else a plain placement (variant 0). */
export function placeWorldStamps(input: Input): TerrainStamp[] {
    const { params, grid, size, style } = input;

    const rnd = mulberry32(input.seed + 7);

    const step = 3;

    const sx = size.w / grid.w;

    const sy = size.h / grid.h;

    const out: TerrainStamp[] = [];

    for (let gy = 1; gy < grid.h - 1; gy += step) {
        for (let gx = 1; gx < grid.w - 1; gx += step) {
            if (out.length >= MAX_STAMPS) return out;

            const jx = Math.min(grid.w - 1, gx + Math.floor(rnd() * step));

            const jy = Math.min(grid.h - 1, gy + Math.floor(rnd() * step));

            const i = jy * grid.w + jx;

            const h = input.heights[i];

            if (h <= SEA_LEVEL || input.lakeDepth[i] > 0.01) continue;

            const biome = classifyLand(h, input.temperature[i], input.moisture[i], input.volcano[i] > 0, params);

            let type: (typeof WORLD_STAMP_TYPES)[number] | null = null;

            let p = 0;

            if (biome === 'volcanic') {
                type = 'volcano';
                p = 0.25;
            } else if (biome === 'mountain-rock' || biome === 'snow') {
                type = biome === 'snow' ? 'mountain-snow' : 'mountain';
                p = 0.5 * params.mountainDensity;
            } else if (biome === 'forest-floor' || biome === 'jungle') {
                type = biome === 'jungle' ? 'palm' : input.temperature[i] < COLD_FOREST ? 'pine' : 'tree';
                p = 0.55 * params.forestDensity;
            }

            if (!type || rnd() > p) continue;

            const x = (jx + 0.5) * sx;

            const y = (jy + 0.5) * sy;

            if (stampVariants(style, type).length > 0) {
                const k = size.w;

                out.push(
                    ...scatterStamps({
                        style,
                        type,
                        center: { x: x / k, y: y / k },
                        radius: (step * sx * 0.5) / k,
                        density: 0.4,
                        existing: out.map((o) => ({ ...o, x: o.x / k, y: o.y / k })),
                        seed: input.seed + out.length,
                        minGap: 0.6,
                    }).map((o) => ({ ...o, x: o.x * k, y: o.y * k }))
                );
            } else {
                out.push({ t: type, v: 0, x, y, s: 1, r: 0 });
            }
        }
    }

    return out;
}
