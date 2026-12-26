import { SEGMENTS } from '@/lib/utils/canvas/terrain/world/roads';
import { clamp } from '@/lib/utils/common/clamp';
import { catmullRom } from '@/lib/utils/terrain/paths/spline';
import { riverWidths } from '@/lib/utils/terrain/paths/widths';
import type { TerrainPath } from '@/types/maps/terrain';

/** River coverage (1 in the water, soft banks) on a w x h grid over the scene, so the player anim mask can treat rivers as water. */
export function riverCover(paths: readonly TerrainPath[], size: { w: number; h: number }, w: number, h: number): Float32Array {
    const out = new Float32Array(w * h);

    const kx = w / size.w;

    const ky = h / size.h;

    for (const path of paths) {
        if (path.kind !== 'river' || path.pts.length < 2 || !(path.w > 0)) continue;

        const line = catmullRom(path.pts, SEGMENTS);

        const widths = riverWidths(path, line);

        for (let i = 0; i < line.length - 1; i++) {
            const [ax, ay] = line[i];

            const [bx, by] = line[i + 1];

            const half = Math.max(widths[i], widths[i + 1]) / 2;

            const reach = Math.max(1, half * kx);

            const steps = Math.max(1, Math.ceil(Math.hypot((bx - ax) * kx, (by - ay) * ky)));

            for (let s = 0; s <= steps; s++) {
                const t = s / steps;

                const cx = (ax + (bx - ax) * t) * kx;

                const cy = (ay + (by - ay) * t) * ky;

                const r = (widths[i] + (widths[i + 1] - widths[i]) * t) * 0.5 * kx;

                const x0 = Math.max(0, Math.floor(cx - reach - 1));

                const x1 = Math.min(w - 1, Math.ceil(cx + reach + 1));

                const y0 = Math.max(0, Math.floor(cy - reach - 1));

                const y1 = Math.min(h - 1, Math.ceil(cy + reach + 1));

                for (let y = y0; y <= y1; y++) {
                    for (let x = x0; x <= x1; x++) {
                        const e = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / Math.max(r, 0.5);

                        const v = 1 - clamp((e - 0.7) / 0.3, 0, 1);

                        if (v > out[y * w + x]) out[y * w + x] = v;
                    }
                }
            }
        }
    }

    return out;
}
