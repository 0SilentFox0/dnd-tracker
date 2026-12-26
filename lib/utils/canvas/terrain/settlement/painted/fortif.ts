import { drawWallFaces, outward, wallLight } from '@/lib/utils/canvas/terrain/settlement/painted/box';
import { LDIR, type PaintCtx, polyPath, rgb, TAU } from '@/lib/utils/canvas/terrain/settlement/style';
import { rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import { GATE_HT, GATE_ROOF, GATE_SIZE, liftSu, TOWER_HT, visibleWalls } from '@/lib/utils/terrain/settlement/oblique';
import type { Pt, RoofKind, SGate, STower } from '@/types/maps/terrain';

const INK = 'rgba(28,16,6,.78)';

/** Cone or spire whose eave circle sits `lift` su above (x, y); wedges are shaded by the NW light. */
export function drawConeOblique(p: PaintCtx, x: number, y: number, r: number, lift: number, coneH: number, rk: RoofKind): void {
    const { c } = p;

    const cy = y - lift;

    const av = p.tex.avg[rk] || [120, 120, 120];

    const n = 10;

    c.save();
    c.lineJoin = 'round';

    for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI;

        const a1 = ((i + 1) / n) * Math.PI;

        const am = (a0 + a1) / 2;

        const k = 0.5 + 0.5 * (Math.cos(am) * LDIR[0] + Math.sin(am) * LDIR[1]);

        c.beginPath();
        c.moveTo(x, cy - coneH);
        c.lineTo(x + Math.cos(a0) * r, cy + Math.sin(a0) * r * 0.45);
        c.lineTo(x + Math.cos(a1) * r, cy + Math.sin(a1) * r * 0.45);
        c.closePath();
        c.fillStyle = rgb(av, 0.55 + k * 0.8);
        c.fill();
        c.strokeStyle = 'rgba(10,6,2,.35)';
        c.lineWidth = 0.6;
        c.stroke();
    }

    c.beginPath();
    c.moveTo(x - r, cy);
    c.lineTo(x, cy - coneH);
    c.lineTo(x + r, cy);
    c.ellipse(x, cy, r, r * 0.45, 0, 0, Math.PI);
    c.strokeStyle = INK;
    c.lineWidth = 1;
    c.stroke();
    c.restore();
}

function towerBody(p: PaintCtx, x: number, y: number, r: number, H: number, light: [string, string]): void {
    const { c } = p;

    c.save();
    c.beginPath();
    c.moveTo(x - r, y);
    c.lineTo(x - r, y - H);
    c.lineTo(x + r, y - H);
    c.lineTo(x + r, y);
    c.ellipse(x, y, r, r, 0, 0, Math.PI);
    c.closePath();

    const g = c.createLinearGradient(x - r, 0, x + r, 0);

    g.addColorStop(0, light[0]);
    g.addColorStop(0.55, '#b3ac98');
    g.addColorStop(1, light[1]);
    c.fillStyle = g;
    c.fill();
    c.clip();
    c.strokeStyle = 'rgba(52,46,36,.45)';
    c.lineWidth = 0.8;

    for (let i = 1; i < 5; i++) {
        c.beginPath();
        c.ellipse(x, y - (H * i) / 5, r, r, 0, 0, Math.PI);
        c.stroke();
    }

    c.fillStyle = '#2a2018';
    c.fillRect(x - 0.7, y + r * 0.25 - H * 0.55, 1.4, 4);
    c.restore();
    c.save();
    c.beginPath();
    c.moveTo(x - r, y - H);
    c.lineTo(x - r, y);
    c.ellipse(x, y, r, r, 0, Math.PI, 0, true);
    c.lineTo(x + r, y - H);
    c.strokeStyle = INK;
    c.lineWidth = 1;
    c.stroke();
    c.restore();
}

export function drawTowerOblique(p: PaintCtx, t: STower): void {
    const { c } = p;

    const H = liftSu(TOWER_HT);

    towerBody(p, t.x, t.y, t.r, H, ['#e2dccb', '#7f7767']);

    if (t.cone || t.roof) {
        c.save();
        c.beginPath();
        c.ellipse(t.x, t.y - H, t.r * 1.12, t.r * 1.12 * 0.5, 0, 0, TAU);
        c.fillStyle = 'rgba(30,22,14,.5)';
        c.fill();
        c.restore();
        drawConeOblique(p, t.x, t.y, t.r * 1.12, H, t.r * 2.1, t.roof === 'terra' ? 'terracotta' : 'slate');

        return;
    }

    c.save();
    c.beginPath();
    c.arc(t.x, t.y - H, t.r, 0, TAU);
    c.fillStyle = '#a49c8a';
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 1;
    c.stroke();
    c.beginPath();
    c.arc(t.x, t.y - H, t.r - 1.1, 0, TAU);
    c.setLineDash([2.4, 2]);
    c.lineWidth = 2.4;
    c.strokeStyle = '#d9d2bf';
    c.stroke();
    c.setLineDash([]);
    c.beginPath();
    c.arc(t.x, t.y - H, t.r - 3.6, 0, TAU);
    c.fillStyle = '#8f8878';
    c.fill();
    c.restore();
}

const WALL_HALF = 4.6;

export function drawWallSegmentOblique(p: PaintCtx, a: Pt, b: Pt, hSu: number, crenel: boolean): void {
    const { c } = p;

    const dx = b[0] - a[0];

    const dy = b[1] - a[1];

    const l = Math.hypot(dx, dy) || 1;

    // South-side normal (y >= 0) so the lit/visible face is always the one nearest the viewer.
    let nx = -dy / l;

    let ny = dx / l;

    if (ny < 0) {
        nx = -nx;
        ny = -ny;
    }

    const o = (q: Pt, s: number): Pt => [q[0] + nx * WALL_HALF * s, q[1] + ny * WALL_HALF * s];

    const A1 = o(a, 1);

    const B1 = o(b, 1);

    const A2 = o(a, -1);

    const B2 = o(b, -1);

    const lift = (q: Pt): Pt => [q[0], q[1] - hSu];

    const light = wallLight(nx, ny);

    c.save();
    c.lineJoin = 'round';

    const hullPts = [A1, B1, lift(B1), lift(A1), A2, B2, lift(B2), lift(A2)];

    const cx = hullPts.reduce((s, q) => s + q[0], 0) / hullPts.length;

    const cy = hullPts.reduce((s, q) => s + q[1], 0) / hullPts.length;

    hullPts.sort((u, v) => Math.atan2(u[1] - cy, u[0] - cx) - Math.atan2(v[1] - cy, v[0] - cx));
    polyPath(c, hullPts);
    c.fillStyle = rgb([176, 168, 148], light);
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 0.9;
    c.stroke();

    if (ny > 0.25) {
        c.strokeStyle = 'rgba(52,46,36,.4)';
        c.lineWidth = 0.7;

        for (const f of [0.33, 0.66]) {
            c.beginPath();
            c.moveTo(A1[0], A1[1] - hSu * f);
            c.lineTo(B1[0], B1[1] - hSu * f);
            c.stroke();
        }
    }

    polyPath(c, [lift(A1), lift(B1), lift(B2), lift(A2)]);
    c.fillStyle = '#cfc8b4';
    c.fill();
    c.strokeStyle = INK;
    c.stroke();

    if (crenel) {
        const n = Math.max(1, Math.round(l / 5));

        c.fillStyle = '#d9d2bf';

        for (let i = 0; i < n; i++) {
            const u = (i + 0.5) / n;

            for (const e of [A1, A2]) {
                const f: Pt = e === A1 ? [B1[0] - A1[0], B1[1] - A1[1]] : [B2[0] - A2[0], B2[1] - A2[1]];

                const x = e[0] + f[0] * u;

                const y = e[1] + f[1] * u - hSu;

                c.fillRect(x - 1.1, y - 2.2, 2.2, 2.2);
                c.strokeRect(x - 1.1, y - 2.2, 2.2, 2.2);
            }
        }
    }

    c.restore();
}

const ARCH_HALF = 6;

const GATE_EAVE = 1.4;

/** Arched passage with a raised portcullis, skewed along the wall from `a` to `b`. */
function drawGateArch(c: CanvasRenderingContext2D, a: Pt, b: Pt, H: number): void {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;

    const dx = (b[0] - a[0]) / l;

    const dy = (b[1] - a[1]) / l;

    const at = (u: number, h: number): Pt => [(a[0] + b[0]) / 2 + dx * u, (a[1] + b[1]) / 2 + dy * u - h];

    const spring = H * 0.42;

    const arch = (half: number, top: number) => {
        c.beginPath();
        c.moveTo(...at(-half, 0));
        c.lineTo(...at(-half, spring));
        c.bezierCurveTo(...at(-half, top), ...at(half, top), ...at(half, spring));
        c.lineTo(...at(half, 0));
        c.closePath();
    };

    c.save();
    c.lineJoin = 'round';
    arch(ARCH_HALF + 1.6, H * 1.02);
    c.fillStyle = '#d6cfbb';
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 0.7;
    c.stroke();
    arch(ARCH_HALF, H * 0.92);
    c.fillStyle = '#1e1710';
    c.fill();
    c.stroke();
    c.clip();
    c.strokeStyle = '#7d6a4c';
    c.lineWidth = 0.8;

    for (let u = -ARCH_HALF + 1.5; u < ARCH_HALF; u += 2.25) {
        c.beginPath();
        c.moveTo(...at(u, H));
        c.lineTo(...at(u, H * 0.45));
        c.stroke();
    }

    c.beginPath();
    c.moveTo(...at(-ARCH_HALF, H * 0.55));
    c.lineTo(...at(ARCH_HALF, H * 0.55));
    c.stroke();
    c.restore();
}

/** Hipped slate roof with the ridge along the wall. */
function drawGateRoof(p: PaintCtx, g: SGate, H: number): void {
    const { c } = p;

    const w = GATE_SIZE.w / 2 + GATE_EAVE;

    const h = GATE_SIZE.h / 2;

    const ca = Math.cos(g.a);

    const sa = Math.sin(g.a);

    const at = (u: number, v: number, lift: number): Pt => [g.x + u * ca - v * sa, g.y + u * sa + v * ca - lift];

    const ridge = h - 6;

    const top = H + GATE_ROOF;

    const faces = [
        { n: [ca, sa], pts: [at(w, -h, H), at(w, h, H), at(0, ridge, top), at(0, -ridge, top)] },
        { n: [-ca, -sa], pts: [at(-w, h, H), at(-w, -h, H), at(0, -ridge, top), at(0, ridge, top)] },
        { n: [-sa, ca], pts: [at(w, h, H), at(-w, h, H), at(0, ridge, top), at(0, ridge, top)] },
        { n: [sa, -ca], pts: [at(-w, -h, H), at(w, -h, H), at(0, -ridge, top), at(0, -ridge, top)] },
    ].sort((a, b) => a.n[1] - b.n[1]);

    const slate = p.tex.avg.slate || [92, 104, 122];

    c.save();
    c.lineJoin = 'round';

    for (const { n, pts } of faces) {
        const [a, b, r1, r0] = pts;

        polyPath(c, pts);
        c.fillStyle = rgb(slate, 0.95 + 0.4 * (n[0] * LDIR[0] + n[1] * LDIR[1]));
        c.fill();
        c.strokeStyle = 'rgba(10,6,2,.3)';
        c.lineWidth = 0.6;

        for (const f of [0.25, 0.5, 0.75]) {
            c.beginPath();
            c.moveTo(a[0] + (r0[0] - a[0]) * f, a[1] + (r0[1] - a[1]) * f);
            c.lineTo(b[0] + (r1[0] - b[0]) * f, b[1] + (r1[1] - b[1]) * f);
            c.stroke();
        }

        polyPath(c, pts);
        c.strokeStyle = INK;
        c.lineWidth = 0.9;
        c.stroke();
    }

    c.restore();
}

export function drawGateOblique(p: PaintCtx, g: SGate, fill: CanvasPattern | string = '#b5ae9c'): void {
    const H = liftSu(GATE_HT);

    const corners = rectCorners({ x: g.x, y: g.y, ...GATE_SIZE, a: g.a });

    drawWallFaces(p, corners, H, { fill, facade: 'stone', kind: 'keep', seed: g.id, openings: false });

    for (const [a, b] of visibleWalls(corners)) {
        const n = outward(corners, a, b);

        const across = Math.abs(n[0] * Math.cos(g.a) + n[1] * Math.sin(g.a)) > 0.7;

        // a face seen almost edge-on has no room for the arch
        if (across && n[1] > 0.3) drawGateArch(p.c, a, b, H);
    }

    drawGateRoof(p, g, H);
}
