import { stampVariants } from '@/lib/constants/terrain/stamps';
import { mulberry32 } from '@/lib/utils/common/rng';
import { classifyLand } from '@/lib/utils/terrain/generate/world/biomes';
import { type Grid, SEA_LEVEL } from '@/lib/utils/terrain/generate/world/heightmap';
import type { WorldParams } from '@/lib/utils/terrain/generate/world/params';
import { scatterStamps } from '@/lib/utils/terrain/stamps';
import { symbolFor } from '@/lib/utils/terrain/world/symbols';
import type { TerrainStamp, TerrainStyle } from '@/types/maps/terrain';

export const WORLD_STAMP_TYPES = ['volcano'] as const;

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

/** Volcano centres only (forests and mountains are auto-stamps); one jittered-grid pass: stamps come from `scatterStamps` when the catalog has the type, else a plain placement (variant 0). */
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

            if (biome !== 'volcanic' || rnd() > 0.25) continue;

            const type = symbolFor(style, 'volcano');

            const x = (jx + 0.5) * sx;

            const y = (jy + 0.5) * sy;

            if (stampVariants(style, type).length > 0) {
                out.push(
                    ...scatterStamps({
                        style,
                        type,
                        center: { x, y },
                        radius: step * sx * 0.5,
                        density: 0.4,
                        existing: out,
                        seed: input.seed + out.length,
                        minGap: 0.6,
                        size,
                    })
                );
            } else {
                out.push({ t: type, v: 0, x, y, s: 1, r: 0 });
            }
        }
    }

    return out;
}
