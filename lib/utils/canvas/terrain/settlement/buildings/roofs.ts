import { colorPlane, inkPlane, type Roofed, type RoofLift } from '@/lib/utils/canvas/terrain/settlement/buildings/roof-planes';
import { hatchPoly, LDIR, type PaintCtx, polyPath, rgb, TAU } from '@/lib/utils/canvas/terrain/settlement/style';
import { rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import { planesOf } from '@/lib/utils/terrain/settlement/parts';
import type { Pt, RoofKind, SBuilding, SPart } from '@/types/maps/terrain';

type PartLike = Pick<SPart, 'x' | 'y' | 'w' | 'h' | 'a' | 'hip' | 'pyr' | 'cut' | 'rk'>;

export function drawRoofPart(p: PaintCtx, part: PartLike, b: Roofed, lift?: RoofLift): void {
    const { c, st, S } = p;

    const { planes, ridge } = planesOf(part as SPart);

    const rk = part.rk || b.rk;

    const ca = Math.cos(part.a);

    const sa = Math.sin(part.a);

    // Back planes first so the front ones cover them.
    const ordered = lift ? planes.slice().sort((u, v) => u.n[0] * sa + u.n[1] * ca - (v.n[0] * sa + v.n[1] * ca)) : planes;

    for (const pl of ordered) {
        if (st === 'c') colorPlane(p, part as SPart, pl, b, rk, lift);
        else inkPlane(p, part as SPart, pl, rk, lift);
    }

    const T = ([x, y]: Pt): Pt => [part.x + x * ca - y * sa, part.y + x * sa + y * ca - (lift ? lift.eave + lift.ridge : 0)];

    const a = T(ridge[0]);

    const e = T(ridge[1]);

    if (Math.hypot(e[0] - a[0], e[1] - a[1]) <= 1.5) return;

    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.lineTo(e[0], e[1]);

    if (st === 'p') {
        c.strokeStyle = S.ink;
        c.lineWidth = 1.5;
        c.stroke();

        return;
    }

    c.strokeStyle = 'rgba(12,6,2,.55)';
    c.lineWidth = 2.4;
    c.stroke();
    c.strokeStyle = rgb(p.tex.avg[rk], rk === 'thatch' ? 0.95 : 1.12);
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(a[0] - 0.4, a[1] - 0.5);
    c.lineTo(e[0] - 0.4, e[1] - 0.5);
    c.stroke();

    if (rk === 'terracotta' || rk === 'slate') {
        c.strokeStyle = 'rgba(20,10,4,.4)';
        c.lineWidth = 1.5;
        c.setLineDash([1.4, 1.6]);
        c.beginPath();
        c.moveTo(a[0], a[1]);
        c.lineTo(e[0], e[1]);
        c.stroke();
        c.setLineDash([]);
    }
}

export function drawChimney(p: PaintCtx, part: PartLike, b: Pick<SBuilding, 'chim' | 'chimS' | 'chimBig'>): void {
    if (!b.chim) return;

    const { c, st, S } = p;

    const ca = Math.cos(part.a);

    const sa = Math.sin(part.a);

    const lx = b.chimS[0] * part.w * 0.27;

    const ly = b.chimS[1] * part.h * 0.2;

    const x = part.x + lx * ca - ly * sa;

    const y = part.y + lx * sa + ly * ca;

    const k = b.chimBig ? 1.7 : 1;

    c.save();
    c.translate(x, y);
    c.scale(k, k);
    c.translate(-x, -y);

    if (st === 'c') {
        c.fillStyle = 'rgba(15,8,3,.4)';
        c.beginPath();
        c.moveTo(x - 2.2, y + 2.2);
        c.lineTo(x + 2.4, y + 2.2);
        c.lineTo(x + 5.4, y + 5.8);
        c.lineTo(x - 1, y + 5.8);
        c.closePath();
        c.fill();
        c.fillStyle = '#7d7567';
        c.fillRect(x - 1.9, y - 1.9, 3.8, 3.8);
        c.fillStyle = '#a39b8a';
        c.fillRect(x - 1.9, y - 1.9, 3.8, 0.9);
        c.fillStyle = '#231c14';
        c.fillRect(x - 1, y - 0.9, 2, 1.8);
        c.strokeStyle = 'rgba(30,24,16,.8)';
        c.lineWidth = 0.6;
        c.strokeRect(x - 1.9, y - 1.9, 3.8, 3.8);
    } else {
        c.fillStyle = '#f6eed6';
        c.fillRect(x - 2.4, y - 2.4, 4.8, 4.8);
        c.strokeStyle = S.ink;
        c.lineWidth = 1;
        c.strokeRect(x - 2.4, y - 2.4, 4.8, 4.8);
        c.fillStyle = S.ink;
        c.fillRect(x - 1, y - 1, 2, 2);
    }

    c.restore();
}

export function drawDormer(p: PaintCtx, b: SBuilding, main: SPart): void {
    const sd = b.chimS[0] > 0 ? 1 : -1;

    const ca = Math.cos(main.a);

    const sa = Math.sin(main.a);

    const lx = main.w * 0.18 * b.chimS[1];

    const ly = sd * main.h * 0.28;

    const d: SPart = {
        x: main.x + lx * ca - ly * sa,
        y: main.y + lx * sa + ly * ca,
        w: main.h * 0.36,
        h: 6.2,
        a: main.a + (sd * Math.PI) / 2,
        cut: true,
        hip: false,
        rk: main.rk || b.rk,
    };

    if (p.st === 'c') {
        polyPath(p.c, rectCorners({ ...d, x: d.x + 1.8, y: d.y + 2.4 }));
        p.c.fillStyle = 'rgba(10,5,0,.3)';
        p.c.fill();
    }

    drawRoofPart(p, d, b);
}

export function drawCone(p: PaintCtx, x: number, y: number, r: number, rk: RoofKind): void {
    const { c, st, S } = p;

    const n = 12;

    const av = p.tex.avg[rk] || [120, 120, 120];

    for (let i = 0; i < n; i++) {
        const a0 = (i / n) * TAU;

        const a1 = ((i + 1) / n) * TAU;

        const am = (a0 + a1) / 2;

        const k = 0.5 + 0.5 * (Math.cos(am) * LDIR[0] + Math.sin(am) * LDIR[1]);

        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + Math.cos(a0) * r, y + Math.sin(a0) * r);
        c.lineTo(x + Math.cos(a1) * r, y + Math.sin(a1) * r);
        c.closePath();

        if (st === 'c') {
            c.fillStyle = rgb(av, 0.55 + k * 0.75);
            c.fill();
            c.strokeStyle = 'rgba(0,0,0,.3)';
            c.lineWidth = 0.6;
            c.stroke();
        } else {
            c.fillStyle = k > 0.45 ? '#f4e9cc' : '#e5d5ac';
            c.fill();
            c.strokeStyle = S.ink;
            c.lineWidth = 0.8;
            c.stroke();

            if (k < 0.35) {
                const tri: Pt[] = [[x, y], [x + Math.cos(a0) * r, y + Math.sin(a0) * r], [x + Math.cos(a1) * r, y + Math.sin(a1) * r]];

                hatchPoly(c, tri, am + 1.5, 2.2, S.ink, 0.6, 0.7);
            }
        }
    }

    if (st === 'c') {
        c.strokeStyle = 'rgba(0,0,0,.18)';
        c.lineWidth = 0.7;

        for (const f of [0.38, 0.68]) {
            c.beginPath();
            c.arc(x, y, r * f, 0, TAU);
            c.stroke();
        }
    }

    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.strokeStyle = st === 'c' ? 'rgba(10,8,5,.65)' : S.ink;
    c.lineWidth = 1.1;
    c.stroke();

    if (st === 'c') {
        c.fillStyle = 'rgba(255,240,200,.5)';
        c.beginPath();
        c.arc(x - r * 0.12, y - r * 0.15, r * 0.1, 0, TAU);
        c.fill();
    }
}

export function drawApse(p: PaintCtx, ap: { x: number; y: number; a: number; r: number; rk: RoofKind }): void {
    const { c, st, S } = p;

    const n = 7;

    const av = p.tex.avg[ap.rk];

    const ca = Math.cos(ap.a);

    const sa = Math.sin(ap.a);

    for (let i = 0; i < n; i++) {
        const a0 = -Math.PI / 2 + (i / n) * Math.PI;

        const a1 = -Math.PI / 2 + ((i + 1) / n) * Math.PI;

        const T = (r: number, aa: number): Pt => [
            ap.x + Math.cos(aa) * r * ca - Math.sin(aa) * r * sa,
            ap.y + Math.cos(aa) * r * sa + Math.sin(aa) * r * ca,
        ];

        const poly: Pt[] = [[ap.x, ap.y], T(ap.r, a0), T(ap.r, a1)];

        const am = (a0 + a1) / 2;

        const nx = Math.cos(am) * ca - Math.sin(am) * sa;

        const ny = Math.cos(am) * sa + Math.sin(am) * ca;

        const k = nx * LDIR[0] + ny * LDIR[1];

        polyPath(c, poly);

        if (st === 'c') {
            c.fillStyle = rgb(av, 0.7 + (k + 1) * 0.25);
            c.fill();
            c.strokeStyle = 'rgba(0,0,0,.4)';
            c.lineWidth = 0.7;
            c.stroke();
        } else {
            c.fillStyle = k > 0 ? '#f6edd2' : '#ead9b0';
            c.fill();
            c.strokeStyle = S.ink;
            c.lineWidth = 1;
            c.stroke();

            if (k < 0) hatchPoly(c, poly, am + 1.2, 2.4, S.ink, 0.7, 0.55);
        }
    }
}
