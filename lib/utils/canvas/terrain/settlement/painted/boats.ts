import { FORE, INK } from '@/lib/utils/canvas/terrain/settlement/painted/oblique';
import { hsl, type PaintCtx } from '@/lib/utils/canvas/terrain/settlement/style';
import { drawDock } from '@/lib/utils/canvas/terrain/settlement/water-objects';
import { rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import { visibleWalls } from '@/lib/utils/terrain/settlement/oblique';
import type { Pt, SBoat, SDock } from '@/types/maps/terrain';

const proj = (x: number, y: number, a: number, u: number, v: number, z: number): Pt => [
    x + Math.cos(a) * u - Math.sin(a) * v,
    y + (Math.sin(a) * u + Math.cos(a) * v) * FORE - z,
];

function hullLocal(L: number, W: number, ship: boolean): Pt[] {
    const pts: Pt[] = [];

    const n = 14;

    for (let i = 0; i <= n; i++) {
        const t = i / n;

        const u = -L / 2 + t * L;

        const prow = ship ? Math.pow(Math.max(0, t - 0.7) / 0.3, 1.6) : Math.pow(Math.max(0, t - 0.55) / 0.45, 1.8);

        const stern = Math.pow(Math.max(0, 0.12 - t) / 0.12, 2) * 0.25;

        pts.push([u, (-W / 2) * (1 - prow - stern)]);
    }

    for (let i = n; i >= 0; i--) pts.push([pts[i][0], -pts[i][1]]);

    return pts;
}

function poly(c: CanvasRenderingContext2D, pts: Pt[]): void {
    c.beginPath();

    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
}

/** Boats seen from the side: hull with a visible flank, mast and sail rise above the water. */
export function drawBoatStanding(p: PaintCtx, b: SBoat): void {
    const { c } = p;

    const L = b.len;

    const W = L * (b.ship ? 0.3 : 0.38);

    const hull = hullLocal(L, W, !!b.ship);

    const gun = b.ship ? 3.4 : 2.2;

    const at = (u: number, v: number, z = 0) => proj(b.x, b.y, b.a, u, v, z);

    c.save();
    c.lineJoin = 'round';
    c.fillStyle = 'rgba(6,28,40,.34)';
    poly(c, hull.map(([u, v]) => at(u * 1.05 + 2, v * 1.2 + 2.5, -0.4)));
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,.35)';
    c.lineWidth = 1;
    poly(c, hull.map(([u, v]) => at(u * 1.1, v * 1.25, 0)));
    c.stroke();

    const hue = b.hue ?? 28;

    const side = hsl(hue, 42, 22);

    for (let z = 0; z <= gun; z += 0.5) {
        poly(c, hull.map(([u, v]) => at(u, v, z)));
        c.fillStyle = side;
        c.fill();
    }

    poly(c, hull.map(([u, v]) => at(u, v, gun)));
    c.fillStyle = hsl(hue, 40, 52);
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 1;
    c.stroke();
    poly(c, hull.map(([u, v]) => at(u * 0.82, v * 0.72, gun)));
    c.fillStyle = hsl(hue, 36, 62);
    c.fill();
    c.strokeStyle = 'rgba(50,30,10,.45)';
    c.lineWidth = 0.6;

    for (let u = -L * 0.4; u < L * 0.45; u += 2.8) {
        const a = at(u, -W * 0.38, gun);

        const z = at(u, W * 0.38, gun);

        c.beginPath();
        c.moveTo(a[0], a[1]);
        c.lineTo(z[0], z[1]);
        c.stroke();
    }

    const masts: { u: number; h: number; wide: number }[] = b.ship ? [{ u: -L * 0.2, h: L * 0.72, wide: L * 0.24 }, { u: L * 0.15, h: L * 0.62, wide: L * 0.2 }] : b.sail ? [{ u: L * 0.04, h: L * 0.85, wide: L * 0.34 }] : [];

    for (const m of masts) {
        const base = at(m.u, 0, gun);

        c.strokeStyle = '#4a3320';
        c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(base[0], base[1]);
        c.lineTo(base[0], base[1] - m.h);
        c.stroke();

        const s0 = at(m.u - m.wide / 2, 0, gun + m.h * 0.2);

        const s1 = at(m.u + m.wide / 2, 0, gun + m.h * 0.2);

        const top = m.h * 0.94 - m.h * 0.2;

        const belly = Math.sin(b.a) * 1.4 + 1;

        c.beginPath();
        c.moveTo(s0[0], s0[1]);
        c.quadraticCurveTo((s0[0] + s1[0]) / 2 + belly, s0[1] - top * 0.5, s0[0] + (s1[0] - s0[0]) * (b.ship ? 1 : 0.5), s0[1] - top);
        c.lineTo(s1[0], s1[1] - (b.ship ? top : 0));
        c.quadraticCurveTo((s0[0] + s1[0]) / 2 + belly + 1, s1[1] + 1.4, s0[0], s0[1]);
        c.closePath();
        c.fillStyle = b.ship ? '#efe7d0' : '#f3ecd6';
        c.fill();
        c.strokeStyle = 'rgba(70,56,34,.75)';
        c.lineWidth = 0.8;
        c.stroke();
    }

    if (b.ship && masts.length) {
        const f = at(masts[1].u, 0, gun + masts[1].h);

        c.fillStyle = '#b03a2e';
        c.beginPath();
        c.moveTo(f[0], f[1]);
        c.lineTo(f[0] + 6, f[1] + 1.6);
        c.lineTo(f[0], f[1] + 3.2);
        c.closePath();
        c.fill();
    }

    c.restore();
}

/** Dock raised on piles: the south edge shows a plank flank over a dark waterline, the deck keeps its flat painter. */
export function drawDockStanding(p: PaintCtx, d: SDock): void {
    const { c } = p;

    const L = Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]);

    const a = Math.atan2(d.b[1] - d.a[1], d.b[0] - d.a[0]);

    const corners = rectCorners({ x: (d.a[0] + d.b[0]) / 2, y: (d.a[1] + d.b[1]) / 2, w: L, h: d.w, a });

    const H = 3.4;

    c.save();
    c.fillStyle = 'rgba(6,28,40,.35)';
    c.beginPath();
    corners.forEach(([x, y], i) => (i ? c.lineTo(x + 2, y + 3.5) : c.moveTo(x + 2, y + 3.5)));
    c.closePath();
    c.fill();

    for (const [u, v] of visibleWalls(corners)) {
        c.beginPath();
        c.moveTo(u[0], u[1] - H);
        c.lineTo(v[0], v[1] - H);
        c.lineTo(v[0], v[1] + 0.8);
        c.lineTo(u[0], u[1] + 0.8);
        c.closePath();

        const g = c.createLinearGradient(0, u[1] - H, 0, u[1] + 1);

        g.addColorStop(0, '#7a5a38');
        g.addColorStop(1, '#2e2016');
        c.fillStyle = g;
        c.fill();
        c.strokeStyle = INK;
        c.lineWidth = 0.8;
        c.stroke();
    }

    c.translate(0, -H);
    drawDock(p, d);
    c.restore();
}
