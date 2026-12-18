import { worldSlot } from '@/lib/constants/terrain/world-channels';
import { clamp } from '@/lib/utils/common/clamp';
import { fbm, valueNoise } from '@/lib/utils/terrain/generate/world/heightmap';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { reliefAt, type ReliefField, ridgePeaks } from '@/lib/utils/terrain/world/relief';

const BAND_MIN = 0.08;

const BAND_MAX = 0.14;

const PEAK_HEIGHT = 0.9;

const PEAK_CELL = 12;

const PUFF_RADIUS = 0.03;

const smooth = (a: number, b: number, x: number): number => {
    const t = clamp((x - a) / (b - a), 0, 1);

    return t * t * (3 - 2 * t);
};

export function autoClouds(set: MaskSet, relief: ReliefField, seed: number): void {
    const { mask, channel } = worldSlot('cloud');

    const data = set.data[mask];

    const noise = valueNoise(seed + 4141);

    const raggedness = valueNoise(seed + 4242);

    for (let y = 0; y < set.h; y++) {
        const v = (y + 0.5) / set.h;

        for (let x = 0; x < set.w; x++) {
            const u = (x + 0.5) / set.w;

            const edge = BAND_MIN + (BAND_MAX - BAND_MIN) * fbm(noise, u * 7, 0.5, 3, 0.55);

            const body = smooth(edge, edge * 0.3, v) * (0.6 + 0.4 * fbm(raggedness, u * 18, v * 18, 3, 0.55));

            data[(y * set.w + x) * 4 + channel] = Math.round(255 * body);
        }
    }

    const radius = PUFF_RADIUS * Math.max(set.w, set.h);

    for (const peak of ridgePeaks(relief, PEAK_HEIGHT, PEAK_CELL)) {
        if (reliefAt(relief, peak.u, peak.v) < PEAK_HEIGHT) continue;

        const cx = peak.u * set.w;

        const cy = peak.v * set.h;

        const y0 = Math.max(0, Math.floor(cy - radius));

        const y1 = Math.min(set.h - 1, Math.ceil(cy + radius));

        const x0 = Math.max(0, Math.floor(cx - radius));

        const x1 = Math.min(set.w - 1, Math.ceil(cx + radius));

        for (let y = y0; y <= y1; y++) {
            for (let x = x0; x <= x1; x++) {
                const d = Math.hypot(x - cx, y - cy) / radius;

                if (d >= 1) continue;

                const rag = 0.7 + 0.3 * fbm(raggedness, (x / set.w) * 30, (y / set.h) * 30, 2, 0.5);

                const i = (y * set.w + x) * 4 + channel;

                data[i] = Math.max(data[i], Math.round(255 * (1 - d * d) * rag));
            }
        }
    }
}
