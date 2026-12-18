import type { Pt } from '@/lib/utils/terrain/paths/spline';

/** A river without per-vertex widths starts at this share of `w` and reaches it fully at the mouth. */
export const RIVER_TAPER_START = 0.35;

function arcFractions(line: readonly Pt[]): number[] {
    const acc = [0];

    for (let i = 1; i < line.length; i++) acc.push(acc[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));

    const total = acc[acc.length - 1] || 1;

    return acc.map((d) => d / total);
}

/** Full river width at every vertex of the (spline-subdivided) `line`: `ws` interpolated by index, else tapered from `w`. */
export function riverWidths(path: { w: number; ws?: readonly number[] }, line: readonly Pt[]): number[] {
    const { ws } = path;

    if (ws && ws.length >= 2 && line.length >= 2) {
        const last = line.length - 1;

        return line.map((_, i) => {
            const at = (i / last) * (ws.length - 1);

            const lo = Math.floor(at);

            const hi = Math.min(ws.length - 1, lo + 1);

            return ws[lo] + (ws[hi] - ws[lo]) * (at - lo);
        });
    }

    return arcFractions(line).map((f) => path.w * (RIVER_TAPER_START + (1 - RIVER_TAPER_START) * f));
}
