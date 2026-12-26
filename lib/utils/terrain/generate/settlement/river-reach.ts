import { bbox, distPoly } from '@/lib/utils/terrain/settlement/geometry';
import type { Pt } from '@/types/maps/terrain';

/** Segments looked at together. */
const RUN = 8;

/** Says whether `distPoly(pts, x, y) < limit`: only the parts of the line whose box is that near are measured. */
export function createReach(pts: Pt[]): (x: number, y: number, limit: number) => boolean {
    const runs: { pts: Pt[]; box: ReturnType<typeof bbox> }[] = [];

    for (let i = 0; i + 1 < pts.length; i += RUN) {
        const part = pts.slice(i, i + RUN + 1);

        runs.push({ pts: part, box: bbox(part) });
    }

    return (x, y, limit) => {
        for (const { pts: part, box: [x0, y0, x1, y1] } of runs) {
            if (x < x0 - limit || x > x1 + limit || y < y0 - limit || y > y1 + limit) continue;

            if (distPoly(part, x, y) < limit) return true;
        }

        return false;
    };
}
