import type { GenCtx } from '@/lib/utils/terrain/generate/settlement/context';
import { pip } from '@/lib/utils/terrain/settlement/geometry';
import type { STree } from '@/types/maps/terrain';

/** Willows grow this near to the river. */
const SHORE = 44;

export function scatterTrees(g: GenCtx): void {
    const { W, H, rr, R, N, M, isV } = g;

    const wallPoly = M.wallPoly;

    for (let gy = 14; gy < H - 6; gy += 15) {
        for (let gx = 14; gx < W - 6; gx += 15) {
            const x = gx + rr(-7, 7);

            const y = gy + rr(-7, 7);

            if (g.blocked(x, y)) continue;

            if (wallPoly && pip(wallPoly, x, y)) continue;

            const f = N.fbm(x / 190 + 40, y / 190 + 11, 3);

            const dc = Math.hypot(x - g.cx, y - g.cy);

            const thr = isV ? 0.57 + Math.max(0, 0.1 - dc / 2200) : 0.6;

            const forest = f + 0.07 * (dc / 500) > thr && R() < 0.7;

            const shore = !forest && g.nearRiver(x, y, SHORE);

            if (!forest && R() > 0.014 && !(shore && R() < 0.06)) continue;

            let sp: STree['sp'];

            let r: number;

            if (shore && R() < 0.5) {
                sp = 'willow';
                r = rr(11, 16);
            } else if (!forest && R() < 0.35) {
                sp = 'bush';
                r = rr(3.5, 6);
            } else if (forest && f > 0.68 && R() < 0.6) {
                sp = 'pine';
                r = rr(8, 14);
            } else if (forest && R() < 0.28) {
                sp = 'birch';
                r = rr(7, 12);
            } else if (R() < 0.12) {
                sp = 'poplar';
                r = rr(6, 9);
            } else {
                sp = 'oak';
                r = rr(8, 16) * (f > 0.66 ? 1.1 : 1);
            }

            if (g.blocked(x + r * 0.4, y) || g.blocked(x - r * 0.4, y) || g.blocked(x, y + r * 0.4) || g.blocked(x, y - r * 0.4)) continue;

            g.markCircle(x, y, r * 0.55);
            M.trees.push({ id: g.id(), x, y, r, sp, j: R() });
        }
    }
}
