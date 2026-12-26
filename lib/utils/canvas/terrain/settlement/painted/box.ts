import { drawOpenings, type FacadeKind } from '@/lib/utils/canvas/terrain/settlement/painted/facade';
import { LDIR, type PaintCtx, polyPath } from '@/lib/utils/canvas/terrain/settlement/style';
import { clamp } from '@/lib/utils/common/clamp';
import { area } from '@/lib/utils/terrain/settlement/geometry';
import { visibleWalls } from '@/lib/utils/terrain/settlement/oblique';
import type { Pt, SBuilding } from '@/types/maps/terrain';

export const wallLight = (nx: number, ny: number): number => clamp(0.9 + 0.22 * (nx * LDIR[0] + ny * LDIR[1]), 0.62, 1.12);

export function outward(corners: Pt[], a: Pt, b: Pt): Pt {
    const sign = area(corners) >= 0 ? 1 : -1;

    const dx = b[0] - a[0];

    const dy = b[1] - a[1];

    const l = Math.hypot(dx, dy) || 1;

    return [(sign * dy) / l, (-sign * dx) / l];
}

export interface FaceStyle {
    fill: CanvasPattern | string;
    facade: FacadeKind;
    kind: SBuilding['kind'];
    seed: number;
    openings: boolean;
    /** Gable roof: end walls get a triangle up to the ridge. */
    gable?: { ridge: Pt; rise: number };
}

function shade(c: CanvasRenderingContext2D, light: number): void {
    if (light < 1) c.fillStyle = `rgba(28,18,44,${((1 - light) * 0.95).toFixed(3)})`;
    else c.fillStyle = `rgba(255,238,190,${((light - 1) * 0.9).toFixed(3)})`;

    c.fill();
}

/** South-facing walls of a prism over `corners`, raised by `H` su. */
export function drawWallFaces(p: PaintCtx, corners: Pt[], H: number, st: FaceStyle): void {
    const { c } = p;

    visibleWalls(corners).forEach(([p0, p1], i) => {
        const [a, b] = p0[0] <= p1[0] ? [p0, p1] : [p1, p0];

        const n = outward(corners, p0, p1);

        const light = wallLight(n[0], n[1]);

        c.save();
        polyPath(c, [a, b, [b[0], b[1] - H], [a[0], a[1] - H]]);
        c.fillStyle = st.fill;
        c.fill();
        shade(c, light);

        const g = c.createLinearGradient(0, a[1], 0, a[1] - Math.min(H, 4));

        g.addColorStop(0, 'rgba(20,12,4,.3)');
        g.addColorStop(1, 'rgba(20,12,4,0)');
        c.fillStyle = g;
        c.fill();
        c.restore();

        if (st.openings) drawOpenings(c, [a, b], H, st.seed + i, st.kind, st.facade);

        c.save();
        c.strokeStyle = 'rgba(28,16,6,.7)';
        c.lineWidth = 0.9;
        c.lineJoin = 'round';
        polyPath(c, [a, b, [b[0], b[1] - H], [a[0], a[1] - H]]);
        c.stroke();
        c.restore();

        const g2 = st.gable;

        if (g2) {
            const dx = (b[0] - a[0]) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);

            const dy = (b[1] - a[1]) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);

            if (Math.abs(dx * g2.ridge[0] + dy * g2.ridge[1]) < 0.5) {
                const tri: Pt[] = [[a[0], a[1] - H], [b[0], b[1] - H], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - H - g2.rise]];

                c.save();
                polyPath(c, tri);
                c.fillStyle = st.fill;
                c.fill();
                shade(c, light);
                c.strokeStyle = 'rgba(28,16,6,.7)';
                c.lineWidth = 0.9;
                c.lineJoin = 'round';
                c.stroke();
                c.restore();
            }
        }
    });
}

/** Flat top of a prism at height `H`. */
export function drawTopFace(p: PaintCtx, corners: Pt[], H: number, fill: string, edge = 'rgba(28,16,6,.75)'): void {
    const { c } = p;

    c.save();
    polyPath(c, corners.map((q): Pt => [q[0], q[1] - H]));
    c.fillStyle = fill;
    c.fill();
    c.strokeStyle = edge;
    c.lineWidth = 0.9;
    c.lineJoin = 'round';
    c.stroke();
    c.restore();
}
