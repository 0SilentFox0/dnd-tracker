import { makeNoise } from '@/lib/utils/battle/map-art/generate/noise';
import { clamp } from '@/lib/utils/common/clamp';
import { CELL_PX } from '@/lib/utils/terrain/convert/from-map-art';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { MaterialId } from '@/types/terrain';


const WARP_CELLS = 0.55;

const WARP_GAIN = 7;

const WARP_ZOOM = 3;

function blurChannel(mask: Uint8ClampedArray, w: number, h: number, ch: number): void {
    const tmp = new Uint8ClampedArray(w * h);

    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            let sum = 0;

            for (let k = -1; k <= 1; k++) sum += mask[(y * w + clamp(x + k, 0, w - 1)) * 4 + ch];

            tmp[y * w + x] = sum / 3;
        }

    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            let sum = 0;

            for (let k = -1; k <= 1; k++) sum += tmp[clamp(y + k, 0, h - 1) * w + x];

            mask[(y * w + x) * 4 + ch] = sum / 3;
        }
}

/** Cell decisions become masks by sampling each pixel through a noise warp, so region edges wander instead of following the grid. */
export function rasterizeCells(input: {
    cells: readonly (MaterialId | null)[];
    cols: number;
    rows: number;
    materials: readonly MaterialId[];
    seed: number;
}): MaskSet {
    const { cells, cols, rows, materials, seed } = input;

    const w = cols * CELL_PX;

    const h = rows * CELL_PX;

    const set = createMaskSet(w, h, Math.max(1, Math.ceil(materials.length / 4)));

    const slot = new Map(materials.map((id, i) => [id, i]));

    const nx = makeNoise(seed ^ 0x2545f491, 3);

    const ny = makeNoise(seed ^ 0x6c8e9cf5, 3);

    const limit = WARP_CELLS * CELL_PX;

    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            const u = (x / CELL_PX) * WARP_ZOOM;

            const v = (y / CELL_PX) * WARP_ZOOM;

            const dx = clamp((nx(u, v) - 0.5) * WARP_GAIN * CELL_PX, -limit, limit);

            const dy = clamp((ny(u + 31, v + 17) - 0.5) * WARP_GAIN * CELL_PX, -limit, limit);

            const cx = clamp(Math.floor((x + 0.5 + dx) / CELL_PX), 0, cols - 1);

            const cy = clamp(Math.floor((y + 0.5 + dy) / CELL_PX), 0, rows - 1);

            const id = cells[cy * cols + cx];

            const mi = id ? slot.get(id) : undefined;

            if (mi !== undefined) set.data[mi >> 2][(y * w + x) * 4 + (mi & 3)] = 255;
        }

    for (let mi = 0; mi < materials.length; mi++) blurChannel(set.data[mi >> 2], w, h, mi & 3);

    return set;
}
