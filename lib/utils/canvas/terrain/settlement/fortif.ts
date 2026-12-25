import { drawCone } from '@/lib/utils/canvas/terrain/settlement/roofs';
import { LDIR, linePath, type PaintCtx, polyPath, TAU } from '@/lib/utils/canvas/terrain/settlement/style';
import { memoOn } from '@/lib/utils/common/memo-last';
import { offsetLine, rectCorners, segInt } from '@/lib/utils/terrain/settlement/geometry';
import { coastFns } from '@/lib/utils/terrain/settlement/scene';
import type { Pt, Settlement, SGate, STower } from '@/types/terrain';

/** Wall towers this close to a placed gate would stand in its passage. */
export const GATE_CLEAR = 28;

/** The painter asks for these once for every tile, with another copy of the settlement each time. */
const WALL = ['wallPoly', 'opts', 'river'] as const;

const SHORE = ['wallPoly', 'opts', 'coast', 'seedKey', 'kind', 'w', 'h'] as const;

export const wallRuns = memoOn<Settlement, (typeof SHORE)[number], Pt[][]>(SHORE, (s) => {
    const wp = s.wallPoly;

    if (!wp || !s.opts.wall) return [];

    const cf = coastFns(s);

    const inSea = (x: number, y: number) => {
        if (!cf) return false;

        const [u, v] = cf.toLocal(x, y);

        return v < cf.coastV(u) + 4;
    };

    const runs: Pt[][] = [];

    let run: Pt[] = [];

    for (let i = 0; i <= wp.length; i++) {
        const q = wp[i % wp.length];

        if (inSea(q[0], q[1])) {
            if (run.length > 1) runs.push(run);

            run = [];
        } else {
            run.push(q);
        }
    }

    if (run.length > 1) runs.push(run);

    if (runs.length > 1 && !inSea(wp[0][0], wp[0][1])) {
        const l = runs.pop()!;

        runs[0] = l.concat(runs[0].slice(1));
    }

    return runs;
});

export interface RiverCrossing {
    x: number;
    y: number;
    ang: number;
}

export const riverCrossings = memoOn<Settlement, (typeof WALL)[number], RiverCrossing[]>(WALL, (s) => {
    const wp = s.wallPoly;

    if (!wp || !s.opts.wall || !s.river) return [];

    const P = s.river.pts;

    const out: RiverCrossing[] = [];

    for (let i = 1; i < wp.length + 1; i++) {
        const a = wp[i - 1];

        const b = wp[i % wp.length];

        for (let j = 1; j < P.length; j++) {
            const h = segInt(a, b, P[j - 1], P[j]);

            if (h) out.push({ x: h.x, y: h.y, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) });
        }
    }

    return out;
});

const TOWERS = [...WALL, ...SHORE, 'gates', 'gateIdx', 'ugates'] as const;

export const wallTowers = memoOn<Settlement, (typeof TOWERS)[number], STower[]>(TOWERS, (s) => {
    const wp = s.wallPoly;

    if (!wp || !s.opts.wall) return [];

    const out: STower[] = [];

    const rw = s.river ? s.river.w / 2 + 9 : 0;

    for (const h of riverCrossings(s)) {
        const dx = Math.cos(h.ang) * rw;

        const dy = Math.sin(h.ang) * rw;

        out.push({ id: 0, x: h.x - dx, y: h.y - dy, r: 9.5, cone: true, roof: 'slate' }, { id: 0, x: h.x + dx, y: h.y + dy, r: 9.5, cone: true, roof: 'slate' });
    }

    const cf = coastFns(s);

    wp.forEach((p, i) => {
        if (i % 2) return;

        if (s.gateIdx.some((g) => Math.abs(((g - i + wp.length * 1.5) % wp.length) - wp.length * 0.5) < 1.5)) return;

        if (s.ugates.some((g) => Math.hypot(g.x - p[0], g.y - p[1]) < GATE_CLEAR)) return;

        if (cf) {
            const [u, v] = cf.toLocal(p[0], p[1]);

            if (v < cf.coastV(u) + 6) return;
        }

        out.push({ id: 0, x: p[0], y: p[1], r: 9.5, cone: i % 4 === 0, roof: i % 8 === 0 ? 'terra' : 'slate' });
    });

    for (const g of s.gates) {
        const nx = -Math.sin(g.a);

        const ny = Math.cos(g.a);

        for (const sd of [-1, 1]) out.push({ id: 0, x: g.x + nx * sd * 17, y: g.y + ny * sd * 17, r: 11, cone: true, roof: 'slate' });
    }

    return out;
});

export function drawWallRun(p: PaintCtx, run: Pt[]): void {
    const { c, st, S } = p;

    if (st === 'c') {
        const base = (w: number, col: string, dx = 0, dy = 0) => {
            c.save();
            c.translate(dx, dy);
            c.lineJoin = 'round';
            c.lineCap = 'butt';
            linePath(c, run);
            c.lineWidth = w;
            c.strokeStyle = col;
            c.stroke();
            c.restore();
        };

        base(11.6, '#2b2621', 1.5, 2.5);
        base(10.2, '#6f685c', 1.3, 2.2);
        base(10, '#2b2621');
        base(8.6, '#c0b9a6');
        base(8.6, 'rgba(120,112,96,.28)');
        c.save();
        c.lineCap = 'butt';
        linePath(c, run);
        c.lineWidth = 3.6;
        c.strokeStyle = '#a39c89';
        c.stroke();
        c.lineWidth = 1;
        c.strokeStyle = 'rgba(60,52,42,.45)';
        c.stroke();
        linePath(c, run);
        c.lineWidth = 8.6;
        c.strokeStyle = 'rgba(70,60,48,.16)';
        c.setLineDash([2, 6.5]);
        c.stroke();
        c.restore();

        for (const off of [-3.7, 3.7]) {
            c.save();
            c.lineCap = 'butt';
            linePath(c, offsetLine(run, off));
            c.setLineDash([2.7, 2.1]);
            c.lineWidth = 3;
            c.strokeStyle = '#2b2621';
            c.stroke();
            c.lineWidth = 1.8;
            c.strokeStyle = off < 0 ? '#e3ddca' : '#c9c2ae';
            c.stroke();
            c.restore();
        }

        c.save();
        linePath(c, run);
        c.lineWidth = 1.2;
        c.strokeStyle = 'rgba(240,235,220,.5)';
        c.translate(-1.5, -1.8);
        c.setLineDash([]);
        c.stroke();
        c.restore();

        return;
    }

    c.save();
    c.lineJoin = 'round';
    c.lineCap = 'butt';
    linePath(c, run);
    c.strokeStyle = S.ink;
    c.lineWidth = 10.4;
    c.stroke();
    c.strokeStyle = '#f0e4c6';
    c.lineWidth = 7.6;
    c.stroke();

    for (const off of [-3.4, 3.4]) {
        linePath(c, offsetLine(run, off));
        c.setLineDash([2.6, 2.2]);
        c.lineWidth = 2.4;
        c.strokeStyle = S.ink;
        c.stroke();
    }

    c.setLineDash([]);
    linePath(c, run);
    c.lineWidth = 0.8;
    c.strokeStyle = S.ink;
    c.globalAlpha = 0.6;
    c.stroke();
    c.restore();
}

export function drawWallTower(p: PaintCtx, t: STower): void {
    const { c, st, S } = p;

    const r = t.r;

    const disc = (rad: number) => {
        c.beginPath();
        c.arc(t.x, t.y, rad, 0, TAU);
    };

    if (st === 'c') {
        disc(r + 1.6);
        c.fillStyle = '#2a251f';
        c.fill();

        const g = c.createRadialGradient(t.x - r * 0.4, t.y - r * 0.45, 1, t.x, t.y, r);

        g.addColorStop(0, '#d9d2c0');
        g.addColorStop(1, '#8b8373');
        disc(r);
        c.fillStyle = g;
        c.fill();

        if (t.cone || t.roof) {
            drawCone(p, t.x, t.y, r * 0.8, t.roof === 'terra' ? 'terracotta' : 'slate');

            return;
        }

        disc(r - 1);
        c.save();
        c.setLineDash([2.4, 2]);
        c.lineWidth = 3;
        c.strokeStyle = '#2a251f';
        c.stroke();
        c.lineWidth = 1.8;
        c.strokeStyle = '#dcd5c2';
        c.stroke();
        c.restore();
        disc(r - 3.6);
        c.fillStyle = '#a49c8a';
        c.fill();
        c.strokeStyle = 'rgba(30,25,20,.55)';
        c.lineWidth = 1;
        c.stroke();
        disc(r * 0.35);
        c.fillStyle = '#8c8575';
        c.fill();

        return;
    }

    disc(r);
    c.fillStyle = '#f0e4c6';
    c.fill();
    c.strokeStyle = S.ink;
    c.lineWidth = 1.6;
    c.stroke();

    if (t.cone || t.roof) {
        drawCone(p, t.x, t.y, r * 0.78, 'slate');

        return;
    }

    disc(r - 1.2);
    c.setLineDash([2.4, 2]);
    c.lineWidth = 2.4;
    c.stroke();
    c.setLineDash([]);
}

export function drawGatehouse(p: PaintCtx, g: SGate): void {
    const { c, st, S } = p;

    const L = 24;

    const Wd = 14;

    const b = { x: g.x, y: g.y, w: Wd, h: L + 10, a: g.a };

    c.save();

    if (st === 'c') {
        polyPath(c, rectCorners(b));
        c.fillStyle = '#bbb4a2';
        c.fill();
        c.strokeStyle = '#2b2621';
        c.lineWidth = 1.4;
        c.stroke();
        polyPath(c, rectCorners(b, -1.5));
        c.setLineDash([2.5, 2]);
        c.lineWidth = 3;
        c.strokeStyle = '#2b2621';
        c.stroke();
        c.lineWidth = 1.8;
        c.strokeStyle = '#e0dac8';
        c.stroke();
        c.setLineDash([]);

        const ca = Math.cos(g.a);

        const sa = Math.sin(g.a);

        for (const sd of [-1, 1]) {
            c.fillStyle = 'rgba(10,5,0,.55)';
            c.beginPath();
            c.arc(g.x + ca * sd * (Wd / 2), g.y + sa * sd * (Wd / 2), 3.6, 0, TAU);
            c.fill();
        }

        polyPath(c, rectCorners({ ...b, w: Wd - 4, h: L - 4 }));
        c.fillStyle = '#4d5a6d';
        c.fill();
        c.strokeStyle = 'rgba(20,16,12,.7)';
        c.lineWidth = 0.8;
        c.stroke();

        const half = (Wd - 4) / 4;

        const lit = ca * LDIR[0] + sa * LDIR[1] >= 0 ? 1 : -1;

        polyPath(c, rectCorners({ x: g.x + ca * lit * half, y: g.y + sa * lit * half, w: half * 2, h: L - 4, a: g.a }));
        c.fillStyle = '#6d7c92';
        c.fill();
        c.stroke();
    } else {
        polyPath(c, rectCorners(b));
        c.fillStyle = '#f0e4c6';
        c.fill();
        c.strokeStyle = S.ink;
        c.lineWidth = 1.6;
        c.stroke();
        polyPath(c, rectCorners({ ...b, w: Wd - 4, h: L - 4 }));
        c.lineWidth = 0.9;
        c.stroke();
    }

    c.restore();
}

export function drawBaileyWall(p: PaintCtx, poly: Pt[]): void {
    drawWallRun(p, [...poly, poly[0]]);
}
