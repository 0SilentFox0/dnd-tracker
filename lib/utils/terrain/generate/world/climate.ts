import { clamp } from '@/lib/utils/common/clamp';
import { type Grid, SEA_LEVEL } from '@/lib/utils/terrain/generate/world/heightmap';
import { columnNoise, columnsOf } from '@/lib/utils/terrain/generate/world/noise';
import type { WorldParams } from '@/lib/utils/terrain/generate/world/params';

export interface Climate {
    temperature: Float32Array;
    moisture: Float32Array;
}

export function generateClimate(p: WorldParams, grid: Grid, heights: Float32Array, seed: number): Climate {
    const noise = columnNoise(seed + 303, { octaves: 3, persistence: 0.5 }, columnsOf(grid.w, (gx) => (gx / grid.w) * 5));

    const temperature = new Float32Array(heights.length);

    const moisture = new Float32Array(heights.length);

    for (let gy = 0; gy < grid.h; gy++) {
        const lat = Math.abs(gy / grid.h - p.equator);

        noise.row((gy / grid.h) * 5);

        let m = 0.5;

        let prev = SEA_LEVEL;

        const start = p.windDir === 1 ? 0 : grid.w - 1;

        for (let k = 0; k < grid.w; k++) {
            const gx = start + p.windDir * k;

            const i = gy * grid.w + gx;

            const h = heights[i];

            if (h < SEA_LEVEL) m = Math.min(1, m + 0.06);
            else m = Math.max(0, m - 0.004 - Math.max(0, h - prev) * 3);

            prev = h;

            const n = noise.at(gx);

            moisture[i] = clamp(m * 0.85 + (n - 0.5) * 0.5 + 0.15 * (1 - lat * 1.5) + 0.15, 0, 1);
            temperature[i] = clamp(1 - lat * 1.7 + (n - 0.5) * 0.15 - Math.max(0, h - SEA_LEVEL) * 0.9, 0, 1);
        }
    }

    return { temperature, moisture };
}
