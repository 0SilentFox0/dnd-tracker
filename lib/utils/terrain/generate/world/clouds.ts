import { worldSlot } from '@/lib/constants/terrain/world-channels';
import { smoothstep } from '@/lib/utils/common/geometry/easing';
import { columnNoise, columnsOf } from '@/lib/utils/terrain/generate/world/noise';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { reliefAt, type ReliefField, ridgePeaks } from '@/lib/utils/terrain/world/relief';

const BAND_MIN = 0.08;

const BAND_MAX = 0.14;

const PEAK_HEIGHT = 0.9;

const PEAK_CELL = 12;

const PUFF_RADIUS = 0.03;

/** Room for rounding between a quick test and the exact one behind it. */
const ROUNDING = 1e-6;

/** How far south the bank of clouds reaches in each column. */
function bankEdges(w: number, seed: number): Float64Array {
    const noise = columnNoise(seed + 4141, { octaves: 3, persistence: 0.55 }, columnsOf(w, (x) => ((x + 0.5) / w) * 7));

    noise.row(0.5);

    return columnsOf(w, (x) => BAND_MIN + (BAND_MAX - BAND_MIN) * noise.at(x));
}

export function autoClouds(set: MaskSet, relief: ReliefField, seed: number): void {
    const { mask, channel } = worldSlot('cloud');

    const data = set.data[mask];

    const edges = bankEdges(set.w, seed);

    const ragged = columnNoise(seed + 4242, { octaves: 3, persistence: 0.55 }, columnsOf(set.w, (x) => ((x + 0.5) / set.w) * 18));

    const south = edges.reduce((most, edge) => Math.max(most, edge));

    for (let y = 0; y < set.h; y++) {
        const v = (y + 0.5) / set.h;

        if (v >= south) {
            for (let at = y * set.w * 4 + channel; at < data.length; at += 4) data[at] = 0;

            break;
        }

        ragged.row(v * 18);

        for (let x = 0; x < set.w; x++) {
            const at = (y * set.w + x) * 4 + channel;

            // south of its edge the bank is empty: nothing to sample
            if (v >= edges[x]) {
                data[at] = 0;

                continue;
            }

            const body = smoothstep(edges[x], edges[x] * 0.3, v) * (0.6 + 0.4 * ragged.at(x));

            data[at] = Math.round(255 * body);
        }
    }

    const puff = columnNoise(seed + 4242, { octaves: 2, persistence: 0.5 }, columnsOf(set.w, (x) => (x / set.w) * 30));

    const radius = PUFF_RADIUS * Math.max(set.w, set.h);

    const reach = radius * radius * (1 + ROUNDING);

    for (const peak of ridgePeaks(relief, PEAK_HEIGHT, PEAK_CELL)) {
        if (reliefAt(relief, peak.u, peak.v) < PEAK_HEIGHT) continue;

        const cx = peak.u * set.w;

        const cy = peak.v * set.h;

        const y0 = Math.max(0, Math.floor(cy - radius));

        const y1 = Math.min(set.h - 1, Math.ceil(cy + radius));

        for (let y = y0; y <= y1; y++) {
            const dy = (y - cy) ** 2;

            if (dy > reach) continue;

            const half = Math.sqrt(reach - dy);

            const x0 = Math.max(0, Math.floor(cx - half));

            const x1 = Math.min(set.w - 1, Math.ceil(cx + half));

            puff.row((y / set.h) * 30);

            for (let x = x0; x <= x1; x++) {
                const i = (y * set.w + x) * 4 + channel;

                // peaks stand close together, so most points are under a thicker puff already; the exact test follows for the rest
                if (data[i] > 255 * (1 - ((x - cx) ** 2 + dy) / (radius * radius)) + 0.5 + ROUNDING) continue;

                const d = Math.hypot(x - cx, y - cy) / radius;

                const full = 255 * (1 - d * d);

                // the noise only thins the puff out
                if (d >= 1 || data[i] >= Math.round(full)) continue;

                data[i] = Math.max(data[i], Math.round(full * (0.7 + 0.3 * puff.at(x))));
            }
        }
    }
}
