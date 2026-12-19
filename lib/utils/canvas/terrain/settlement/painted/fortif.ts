import { drawTopFace, drawWallFaces, outward, wallLight } from '@/lib/utils/canvas/terrain/settlement/painted/box';
import { LDIR, type PaintCtx, polyPath, rgb, TAU } from '@/lib/utils/canvas/terrain/settlement/style';
import { rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import { GATE_HT, GATE_SIZE, liftSu, TOWER_HT, visibleWalls } from '@/lib/utils/terrain/settlement/oblique';
import type { Pt, RoofKind, SGate, STower } from '@/types/terrain';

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

export function drawGateOblique(p: PaintCtx, g: SGate, fill: CanvasPattern | string = '#b5ae9c'): void {
    const { c } = p;

    const H = liftSu(GATE_HT);

    const corners = rectCorners({ x: g.x, y: g.y, ...GATE_SIZE, a: g.a });

    drawWallFaces(p, corners, H, { fill, facade: 'stone', kind: 'keep', seed: g.id, openings: false });

    const road: Pt = [Math.cos(g.a), Math.sin(g.a)];

    for (const [a, b] of visibleWalls(corners)) {
        const n = outward(corners, a, b);

        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);

        if (Math.abs(n[0] * road[0] + n[1] * road[1]) < 0.7 || len < 10) continue;

        const mx = (a[0] + b[0]) / 2;

        const my = (a[1] + b[1]) / 2;

        c.save();
        c.beginPath();
        c.moveTo(mx - 4, my);
        c.lineTo(mx - 4, my - H * 0.55);
        c.quadraticCurveTo(mx, my - H * 0.95, mx + 4, my - H * 0.55);
        c.lineTo(mx + 4, my);
        c.closePath();
        c.fillStyle = '#1e1710';
        c.fill();
        c.strokeStyle = '#e0dac8';
        c.lineWidth = 0.8;
        c.stroke();
        c.restore();
    }

    drawTopFace(p, corners, H, '#a39c8a');

    c.save();
    polyPath(c, rectCorners({ x: g.x, y: g.y, w: GATE_SIZE.w - 3, h: GATE_SIZE.h - 3, a: g.a }).map((q): Pt => [q[0], q[1] - H]));
    c.setLineDash([2.5, 2]);
    c.lineWidth = 2.2;
    c.strokeStyle = '#d9d2bf';
    c.stroke();
    c.restore();
}
