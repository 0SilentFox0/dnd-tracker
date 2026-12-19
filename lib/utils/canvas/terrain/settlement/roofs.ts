import { hash2, hatchPoly, LDIR, type PaintCtx, patMatrix, polyPath, rgb, TAU } from '@/lib/utils/canvas/terrain/settlement/style';
import { bbox, rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import { type Plane, planesOf } from '@/lib/utils/terrain/settlement/parts';
import type { Pt, RoofKind, SBuilding, SPart } from '@/types/terrain';

type Roofed = Pick<SBuilding, 'rk' | 'ox' | 'oy' | 'ps' | 'tint' | 'wear'> & { tintA?: number };

/** Oblique raise in su: eaves rise by `eave`, ridge vertices (local y = 0) by `eave + ridge`. */
export interface RoofLift {
    eave: number;
    ridge: number;
}

export function fillPlane(p: PaintCtx, part: SPart, pl: Plane, b: Roofed, rk: RoofKind, lift?: RoofLift): void {
    const { c, st, S } = p;

    const ca = Math.cos(part.a);

    const sa = Math.sin(part.a);

    const T = ([x, y]: Pt): Pt => [part.x + x * ca - y * sa, part.y + x * sa + y * ca];

    const pw = pl.p.map((q): Pt => {
        const w = T(q);

        return lift ? [w[0], w[1] - lift.eave - (q[1] === 0 ? lift.ridge : 0)] : w;
    });

    const nx = pl.n[0] * ca - pl.n[1] * sa;

    const ny = pl.n[0] * sa + pl.n[1] * ca;

    const k = nx * LDIR[0] + ny * LDIR[1];

    polyPath(c, pw);

    if (st === 'c') {
        c.save();

        const pat = p.tex.pat[rk];

        if (pat) {
            const sc = b.ps * (rk === 'thatch' ? 1.15 : rk === 'stone' ? 1.5 : 1);

            pat.setTransform(patMatrix(part.x + b.ox, part.y + b.oy - (lift?.eave ?? 0), ((part.a + pl.rot) * 180) / Math.PI, sc));
            c.fillStyle = pat;
        } else {
            c.fillStyle = rgb(p.tex.avg[rk], 0.9 + (k > 0 ? 0.12 : -0.1));
        }

        c.fill();
        c.clip();

        const [x0, y0, x1, y1] = bbox(pw);

        const rw = x1 - x0 + 2;

        const rh = y1 - y0 + 2;

        c.globalCompositeOperation = 'multiply';
        c.globalAlpha = b.tintA ?? 0.3;
        c.fillStyle = b.tint;
        c.fillRect(x0 - 1, y0 - 1, rw, rh);
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'source-over';

        const pr = pw.map((q) => q[0] * nx + q[1] * ny);

        const pmin = Math.min(...pr);

        const pmax = Math.max(...pr);

        if (pmax - pmin > 1) {
            const g = c.createLinearGradient(nx * pmin, ny * pmin, nx * pmax, ny * pmax);

            g.addColorStop(0, 'rgba(255,240,210,.06)');
            g.addColorStop(0.7, 'rgba(0,0,0,0)');
            g.addColorStop(1, 'rgba(10,5,0,.2)');
            c.fillStyle = g;
            c.fillRect(x0 - 1, y0 - 1, rw, rh);
        }

        if (k < 0) {
            c.globalCompositeOperation = 'multiply';
            c.globalAlpha = Math.min(0.7, 0.3 + -k * 0.4);
            c.fillStyle = 'rgb(96,94,134)';
            c.fillRect(x0 - 1, y0 - 1, rw, rh);
        } else {
            c.globalCompositeOperation = 'soft-light';
            c.globalAlpha = 0.35 + k * 0.6;
            c.fillStyle = 'rgb(255,236,190)';
            c.fillRect(x0 - 1, y0 - 1, rw, rh);
            c.globalCompositeOperation = 'screen';
            c.globalAlpha = 0.06 + k * 0.14;
            c.fillRect(x0 - 1, y0 - 1, rw, rh);
        }

        c.globalAlpha = 1;
        c.globalCompositeOperation = 'source-over';

        if (b.wear && rw > 8 && rh > 8) {
            const hx = hash2(part.x, part.y, pl.rot);

            const cxw = x0 + rw * (0.2 + 0.6 * hx);

            const cyw = y0 + rh * (0.2 + 0.6 * hash2(part.y, part.x, 2));

            const rad = Math.max(rw, rh) * 0.35;

            const gg = c.createRadialGradient(cxw, cyw, 0, cxw, cyw, rad);

            const moss = rk !== 'moss' && hx > 0.5;

            gg.addColorStop(0, moss ? 'rgba(80,110,50,.34)' : 'rgba(30,20,10,.22)');
            gg.addColorStop(1, 'rgba(0,0,0,0)');
            c.fillStyle = gg;
            c.fillRect(x0 - 1, y0 - 1, rw, rh);
        }

        c.restore();
        c.strokeStyle = 'rgba(18,10,4,.5)';
        c.lineWidth = 0.85;
        c.lineJoin = 'round';
        polyPath(c, pw);
        c.stroke();

        if (k > 0.15) {
            c.save();
            c.strokeStyle = `rgba(255,244,215,${0.12 + k * 0.3})`;
            c.lineWidth = 0.7;
            c.beginPath();
            c.moveTo(pw[0][0] - 0.4, pw[0][1] - 0.4);

            for (let i = 1; i < pw.length; i++) c.lineTo(pw[i][0] - 0.4, pw[i][1] - 0.4);

            c.stroke();
            c.restore();
        }

        return;
    }

    c.fillStyle = k > 0 ? '#f6edd2' : '#ead9b0';
    c.fill();
    c.save();
    polyPath(c, pw);
    c.clip();

    const slope = Math.atan2(ny, nx);

    c.strokeStyle = S.ink;
    c.lineWidth = 0.55;
    c.globalAlpha = rk === 'thatch' ? 0.22 : 0.3;

    const [x0, y0, x1, y1] = bbox(pw);

    const r = Math.hypot(x1 - x0, y1 - y0) / 2 + 2;

    c.translate((x0 + x1) / 2, (y0 + y1) / 2);
    c.rotate(slope + Math.PI / 2);
    c.beginPath();

    for (let y = -r; y < r; y += rk === 'thatch' ? 2.6 : 3.4) {
        c.moveTo(-r, y);
        c.lineTo(r, y);
    }

    c.stroke();
    c.restore();

    if (k < -0.05) hatchPoly(c, pw, slope + 0.18, 2.5, S.ink, 0.75, 0.35 + Math.min(0.45, -k * 0.7));
    else if (k < 0.3) hatchPoly(c, pw, slope + 0.18, 4.2, S.ink, 0.6, 0.25);

    c.strokeStyle = S.ink;
    c.lineWidth = 1.1;
    c.lineJoin = 'round';
    polyPath(c, pw);
    c.stroke();
}

type PartLike = Pick<SPart, 'x' | 'y' | 'w' | 'h' | 'a' | 'hip' | 'pyr' | 'cut' | 'rk'>;

export function drawRoofPart(p: PaintCtx, part: PartLike, b: Roofed, lift?: RoofLift): void {
    const { c, st, S } = p;

    const { planes, ridge } = planesOf(part as SPart);

    const rk = part.rk || b.rk;

    const ca = Math.cos(part.a);

    const sa = Math.sin(part.a);

    // Back planes first so the front ones cover them.
    const ordered = lift ? planes.slice().sort((u, v) => u.n[0] * sa + u.n[1] * ca - (v.n[0] * sa + v.n[1] * ca)) : planes;

    for (const pl of ordered) fillPlane(p, part as SPart, pl, b, rk, lift);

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
