import { bbox, centroid, pip } from '@/lib/utils/terrain/settlement/geometry';
import type { Pt } from '@/types/maps/terrain';

const GS = 2;

/** Which ground is taken, on a grid of `GS` su. */
export interface Occupancy {
    blocked(x: number, y: number): boolean;
    markCircle(x: number, y: number, r: number): void;
    markLine(pts: Pt[], w: number): void;
    markPoly(p: Pt[]): void;
    markWhere(pred: (x: number, y: number) => boolean, dilate: number): void;
    polyFree(p: Pt[], step?: number): boolean;
}

export function createOccupancy(W: number, H: number): Occupancy {
    const GW = Math.ceil(W / GS);

    const GH = Math.ceil(H / GS);

    const G = new Uint8Array(GW * GH);

    const blocked = (x: number, y: number) =>
        x < 4 || y < 4 || x >= W - 4 || y >= H - 4 ? true : G[((y / GS) | 0) * GW + ((x / GS) | 0)] > 0;

    const markCircle = (x: number, y: number, r: number) => {
        for (let j = Math.max(0, ((y - r) / GS) | 0); j <= Math.min(GH - 1, ((y + r) / GS) | 0); j++) {
            for (let i = Math.max(0, ((x - r) / GS) | 0); i <= Math.min(GW - 1, ((x + r) / GS) | 0); i++) {
                const dx = i * GS + 1 - x;

                const dy = j * GS + 1 - y;

                if (dx * dx + dy * dy <= r * r) G[j * GW + i] = 1;
            }
        }
    };

    const markLine = (pts: Pt[], w: number) => {
        const r = w / 2;

        for (let i = 1; i < pts.length; i++) {
            const a = pts[i - 1];

            const b = pts[i];

            const L = Math.hypot(b[0] - a[0], b[1] - a[1]);

            const k = Math.max(1, Math.ceil(L / 2));

            for (let j = 0; j <= k; j++) markCircle(a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k, r);
        }
    };

    const markPoly = (p: Pt[]) => {
        const [x0, y0, x1, y1] = bbox(p);

        for (let j = Math.max(0, (y0 / GS) | 0); j <= Math.min(GH - 1, (y1 / GS) | 0); j++) {
            for (let i = Math.max(0, (x0 / GS) | 0); i <= Math.min(GW - 1, (x1 / GS) | 0); i++) {
                if (pip(p, i * GS + 1, j * GS + 1)) G[j * GW + i] = 1;
            }
        }
    };

    /** Widens what is marked along each of `lines` by `by` cells to both sides. */
    const spread = (lines: number, length: number, step: number, next: number, by: number) => {
        for (let l = 0; l < lines; l++) {
            const start = l * next;

            // the last marked cell passed; what is written behind it is never read again as marked
            let last = -Infinity;

            for (let i = 0; i < length; i++) {
                const at = start + i * step;

                if (G[at] === 1) {
                    for (let k = Math.max(0, i - by, last + 1); k < i; k++) G[start + k * step] = 1;

                    last = i;
                } else if (i - last <= by) G[at] = 2;
            }

            for (let i = 0; i < length; i++) if (G[start + i * step] === 2) G[start + i * step] = 1;
        }
    };

    const markWhere = (pred: (x: number, y: number) => boolean, dilate: number) => {
        for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) if (pred(i * GS, j * GS)) G[j * GW + i] = 1;

        spread(GH, GW, 1, GW, dilate);
        spread(GW, GH, GW, 1, dilate);
    };

    const polyFree = (p: Pt[], step = GS * 2) => {
        const [x0, y0, x1, y1] = bbox(p);

        for (let y = y0; y <= y1; y += step) {
            for (let x = x0; x <= x1; x += step) {
                if (pip(p, x, y) && blocked(x, y)) return false;
            }
        }

        const c = centroid(p);

        for (const q of p) {
            if (blocked(q[0] * 0.92 + c[0] * 0.08, q[1] * 0.92 + c[1] * 0.08)) return false;
        }

        return true;
    };

    return { blocked, markCircle, markLine, markPoly, markWhere, polyFree };
}
