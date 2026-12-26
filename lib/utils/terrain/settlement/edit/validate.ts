import { type Bundle, fpOfItems, obstacles } from '@/lib/utils/terrain/settlement/edit/footprints';
import { gateTaken, isLoneGate } from '@/lib/utils/terrain/settlement/edit/gates';
import type { PaintedShore } from '@/lib/utils/terrain/settlement/edit/painted-shore';
import { bboxOf, roadDist, waterD } from '@/lib/utils/terrain/settlement/edit/queries';
import { closed, distPoly, pip, polyD, samples, satOverlap } from '@/lib/utils/terrain/settlement/geometry';
import type { Settlement } from '@/types/maps/terrain';

export type PlaceReason = 'edge' | 'occupied' | 'water' | 'road' | 'field' | 'wall' | 'tree' | 'needWater' | 'needWall';

export function validate(s: Settlement, add: Bundle, painted?: PaintedShore | null): PlaceReason | null {
    // a gate replaces a piece of the wall, so the wall and the road under it are not obstacles
    if (isLoneGate(add)) {
        for (const g of add.ugates) {
            if (gateTaken(s, g)) return 'occupied';

            if (waterD(s, g.x, g.y, painted) < 4) return 'water';
        }

        return null;
    }

    const fps = fpOfItems(add);

    const ob = obstacles(s);

    for (const f of fps) {
        const [x0, y0, x1, y1] = f.bb;

        if (x0 < 5 || y0 < 5 || x1 > s.w - 5 || y1 > s.h - 5) return 'edge';

        if (f.k === 'k') continue;

        for (const q of ob) {
            if (q.bb[0] >= x1 || q.bb[2] <= x0 || q.bb[1] >= y1 || q.bb[3] <= y0) continue;

            if (satOverlap(f.poly, q.poly)) return 'occupied';
        }

        for (const [x, y] of samples(f.poly)) {
            if (waterD(s, x, y, painted) < 2) return 'water';

            if (roadDist(s, x, y) < 1.5) return 'road';

            for (const fl of s.fields) {
                const b = bboxOf(fl, fl.poly);

                if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue;

                if (pip(fl.poly, x, y)) return 'field';
            }

            if (s.wallPoly && distPoly(closed(s.wallPoly), x, y) < 9) return 'wall';
        }
    }

    if (!add.houses.length) {
        for (const t of add.trees) {
            if (waterD(s, t.x, t.y, painted) < t.r * 0.4) return 'water';

            if (roadDist(s, t.x, t.y) < t.r * 0.3) return 'road';

            for (const q of ob) {
                if (t.x < q.bb[0] - t.r || t.x > q.bb[2] + t.r || t.y < q.bb[1] - t.r || t.y > q.bb[3] + t.r) continue;

                if (polyD(q.poly, t.x, t.y) < t.r * 0.5) return 'occupied';
            }

            for (const o of s.trees) if (Math.hypot(o.x - t.x, o.y - t.y) < (o.r + t.r) * 0.6) return 'tree';

            for (const fl of s.fields) if (pip(fl.poly, t.x, t.y)) return 'field';
        }
    }

    return null;
}
