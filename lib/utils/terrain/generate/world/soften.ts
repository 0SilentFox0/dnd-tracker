import { clamp } from '@/lib/utils/common/clamp';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';

export const SEA = 255;

function boxBlur(src: Float32Array, w: number, h: number, r: number, tmp: Float32Array): void {
    const win = 2 * r + 1;

    for (let y = 0; y < h; y++) {
        const row = y * w;

        let sum = 0;

        for (let x = -r; x <= r; x++) sum += src[row + clamp(x, 0, w - 1)];

        for (let x = 0; x < w; x++) {
            tmp[row + x] = sum / win;
            sum += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
        }
    }

    for (let x = 0; x < w; x++) {
        let sum = 0;

        for (let y = -r; y <= r; y++) sum += tmp[clamp(y, 0, h - 1) * w + x];

        for (let y = 0; y < h; y++) {
            src[y * w + x] = sum / win;
            sum += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
        }
    }
}

/**
 * Writes land biome channels with feathered transitions. `biome[i]` is a mask slot, or SEA for water.
 * Layers composite in slot order, so each slot's alpha is w_k / (w_0 + ... + w_k): the blend is exact
 * and land stays fully opaque (no sea bleeding through at biome borders).
 */
export function softenBiomes(biome: Uint8Array, masks: MaskSet, slots: readonly number[], radius: number): void {
    const { w, h } = masks;

    const n = w * h;

    const weight = new Float32Array(n);

    const tmp = new Float32Array(n);

    const cumulative = new Float32Array(n);

    for (const slot of slots) {
        let present = false;

        for (let i = 0; i < n; i++) {
            const hit = biome[i] === slot;

            weight[i] = hit ? 1 : 0;
            present ||= hit;
        }

        if (!present) continue;

        boxBlur(weight, w, h, radius, tmp);
        boxBlur(weight, w, h, radius, tmp);

        const data = masks.data[slot >> 2];

        const ch = slot & 3;

        for (let i = 0; i < n; i++) {
            if (biome[i] === SEA) continue;

            cumulative[i] += weight[i];

            data[i * 4 + ch] = cumulative[i] > 1e-6 ? Math.round((255 * weight[i]) / cumulative[i]) : 0;
        }
    }
}
