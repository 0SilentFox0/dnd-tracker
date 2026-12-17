import type { Region } from '@/lib/utils/terrain/generate/location/geo';
import { type LocationParams, type Rng, rrange } from '@/lib/utils/terrain/generate/location/params';
import type { TerrainPath } from '@/types/terrain';

export interface Plot {
    x: number;
    y: number;
    w: number;
    h: number;
    r: number;
    /** Normalized distance from the centre (1 = settlement edge). */
    d: number;
    row: 0 | 1;
}

const SETBACK = 3;

export function makePlots(roads: TerrainPath[], region: Region, params: LocationParams, rng: Rng, limit: number): Plot[] {
    const plots: Plot[] = [];

    const compact = params.kind === 'hamlet' || params.kind === 'village';

    for (const road of roads) {
        let acc = 0;

        let next = rrange(rng, 6, 18);

        for (let i = 1; i < road.pts.length; i++) {
            const [ax, ay] = road.pts[i - 1];

            const [bx, by] = road.pts[i];

            const seg = Math.hypot(bx - ax, by - ay);

            if (seg === 0) continue;

            const ang = Math.atan2(by - ay, bx - ax);

            acc += seg;

            while (acc >= next) {
                acc -= next;
                next = compact ? rrange(rng, 28, 44) : rrange(rng, 20, 32);

                const t = 1 - acc / seg;

                const px = ax + (bx - ax) * t;

                const py = ay + (by - ay) * t;

                const width = Math.max(14, next - 3);

                for (const side of [1, -1]) {
                    for (const row of [0, 1] as const) {
                        const depth = rrange(rng, 14, compact ? 24 : 20);

                        const off = road.w / 2 + SETBACK + depth / 2 + (row === 1 ? depth + 3 : 0);

                        const x = px - Math.sin(ang) * off * side;

                        const y = py + Math.cos(ang) * off * side;

                        const d = Math.hypot((x - region.cx) / region.rx, (y - region.cy) / region.ry);

                        const keep = params.density * (1.1 - 0.5 * d) * (row === 1 ? 0.7 : 1);

                        if (d > 1 || rng() > keep || (row === 1 && params.density < 0.5)) continue;

                        plots.push({ x, y, w: width, h: depth, r: ang, d, row });
                    }
                }

                if (plots.length >= limit * 4) return plots;
            }
        }
    }

    return plots;
}
