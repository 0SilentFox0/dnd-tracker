import { drawDecorItem } from '@/lib/utils/canvas/terrain/settlement/decor';
import { hash2, hsl, type PaintCtx, TAU } from '@/lib/utils/canvas/terrain/settlement/style';
import { drawDock } from '@/lib/utils/canvas/terrain/settlement/water-objects';
import { rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import { visibleWalls } from '@/lib/utils/terrain/settlement/oblique';
import type { Pt, SBoat, SDecor, SDock, STree } from '@/types/terrain';

/** Vertical squash of ground-plane distances in the oblique view. */
const FORE = 0.62;

const INK = 'rgba(28,16,6,.78)';

const circle = (c: CanvasRenderingContext2D, x: number, y: number, r: number) => {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
};

export const WINDMILL_RISE = 38;

function treeTrunk(p: PaintCtx, t: STree, h: number, col: string): void {
    const { c } = p;

    const w = Math.max(1.6, t.r * 0.16);

    c.fillStyle = col;
    c.strokeStyle = INK;
    c.lineWidth = 0.7;
    c.beginPath();
    c.moveTo(t.x - w * 1.3, t.y + 0.5);
    c.lineTo(t.x - w * 0.7, t.y - h);
    c.lineTo(t.x + w * 0.7, t.y - h);
    c.lineTo(t.x + w * 1.3, t.y + 0.5);
    c.closePath();
    c.fill();
    c.stroke();
}

function canopyBlobs(p: PaintCtx, t: STree, cx: number, cy: number, n: number, spread: number, rad: number, hue: number, sat: number, lum: number): void {
    const { c } = p;

    const r = t.r;

    const blobs: [number, number, number][] = [];

    for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + hash2(t.x, t.y, 1) * 6;

        const d = r * spread * (0.7 + 0.5 * hash2(t.x, t.y, i + 3));

        blobs.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, r * rad * (0.8 + 0.4 * hash2(t.x, t.y, i + 9))]);
    }

    blobs.push([cx, cy - r * 0.1, r * rad * 1.15]);

    for (const [x, y, rd] of blobs) {
        circle(c, x, y, rd);
        c.fillStyle = hsl(hue, sat, lum - 13);
        c.fill();
        c.strokeStyle = 'rgba(8,28,10,.65)';
        c.lineWidth = 1;
        c.stroke();
    }

    for (const [x, y, rd] of blobs) {
        circle(c, x - r * 0.1, y - r * 0.14, rd * 0.74);
        c.fillStyle = hsl(hue, sat + 2, lum);
        c.fill();
    }

    for (const [x, y, rd] of blobs) {
        circle(c, x - r * 0.22, y - r * 0.28, rd * 0.38);
        c.fillStyle = hsl(hue + 8, sat + 6, lum + 12);
        c.fill();
    }
}

function drawPine(p: PaintCtx, t: STree): void {
    const { c } = p;

    const r = t.r;

    const hue = 150 + t.j * 30;

    treeTrunk(p, t, r * 0.5, '#4f3319');

    const layers: [number, number][] = [[1, 0.3], [0.78, 1.1], [0.55, 1.9]];

    for (const [k, lift] of layers) {
        const by = t.y - r * lift * 0.6;

        const w = r * k;

        const h = r * 1.05;

        c.beginPath();
        c.moveTo(t.x - w, by);
        c.lineTo(t.x, by - h);
        c.lineTo(t.x + w, by);
        c.quadraticCurveTo(t.x, by + r * 0.18, t.x - w, by);
        c.closePath();
        c.fillStyle = hsl(hue, 34, 22 + lift * 4);
        c.fill();
        c.strokeStyle = 'rgba(6,20,12,.75)';
        c.lineWidth = 0.9;
        c.stroke();
        c.beginPath();
        c.moveTo(t.x, by - h);
        c.lineTo(t.x + w, by);
        c.quadraticCurveTo(t.x + w * 0.3, by + r * 0.1, t.x, by + r * 0.05);
        c.closePath();
        c.fillStyle = 'rgba(0,18,10,.32)';
        c.fill();
    }
}

/** A tree stood up on its trunk; species change the silhouette, not just the tint. */
export function drawTreeStanding(p: PaintCtx, t: STree): void {
    const { c } = p;

    const r = t.r;

    const j = t.j ?? hash2(t.x, t.y);

    c.save();
    c.lineJoin = 'round';

    switch (t.sp) {
        case 'pine':
            drawPine(p, t);
            break;
        case 'poplar': {
            treeTrunk(p, t, r * 0.6, '#5a3a1e');

            for (const [dy, k] of [[1.1, 0.55], [1.9, 0.5], [2.6, 0.38]]) canopyBlobs(p, t, t.x, t.y - r * dy, 3, 0.18, k, 100 + j * 14, 38, 26 + hash2(t.x, t.y, 5) * 6);

            break;
        }

        case 'willow': {
            treeTrunk(p, t, r * 0.7, '#4d3a22');
            canopyBlobs(p, t, t.x, t.y - r * 1.3, 4, 0.35, 0.6, 88 + j * 10, 34, 30);
            c.lineCap = 'round';
            c.lineWidth = 1.4;

            for (let i = 0; i < 16; i++) {
                const x = t.x + (hash2(t.x, t.y, i + 40) - 0.5) * r * 1.7;

                c.strokeStyle = hsl(80 + hash2(t.x, t.y, i + 60) * 20, 36, 36 + hash2(t.x, t.y, i + 80) * 14);
                c.beginPath();
                c.moveTo(x, t.y - r * 1.3);
                c.quadraticCurveTo(x + (x - t.x) * 0.25, t.y - r * 0.8, x + (x - t.x) * 0.1, t.y - r * (0.3 + hash2(t.x, t.y, i) * 0.4));
                c.stroke();
            }

            break;
        }

        case 'bush':
            canopyBlobs(p, t, t.x, t.y - r * 0.5, 3, 0.5, 0.55, 95 + j * 30, 36, 32 + hash2(t.x, t.y, 3) * 10);
            break;
        case 'birch': {
            treeTrunk(p, t, r * 0.95, '#e7e4d6');
            c.fillStyle = '#3a342a';

            for (let i = 0; i < 3; i++) c.fillRect(t.x - 0.9 + (i % 2) * 0.8, t.y - r * (0.2 + i * 0.25), 1.2, 0.8);

            canopyBlobs(p, t, t.x, t.y - r * 1.5, 4, 0.4, 0.55, 92 + j * 14, 32, 44 + hash2(t.x, t.y, 5) * 8);
            break;
        }

        default: {
            treeTrunk(p, t, r * 0.9, '#5a3a1e');
            canopyBlobs(p, t, t.x, t.y - r * 1.5, 5, 0.42, 0.62, t.sp === 'fruit' ? 88 + j * 12 : 78 + j * 38, 30 + hash2(t.x, t.y, 4) * 14, 28 + hash2(t.x, t.y, 6) * 10);

            if (t.sp === 'fruit') {
                c.fillStyle = j > 0.5 ? '#d6392b' : '#f4f0dc';

                for (let i = 0; i < 6; i++) {
                    circle(c, t.x + (hash2(t.x, t.y, i) - 0.5) * r * 1.4, t.y - r * 1.5 + (hash2(t.x, t.y, i + 7) - 0.5) * r * 1.1, 0.9);
                    c.fill();
                }
            }
        }
    }

    c.restore();
}

function stoneCylinder(p: PaintCtx, x: number, y: number, r: number, h: number, light: string, dark: string): void {
    const { c } = p;

    const g = c.createLinearGradient(x - r, 0, x + r, 0);

    g.addColorStop(0, light);
    g.addColorStop(1, dark);
    c.beginPath();
    c.moveTo(x - r, y - h);
    c.lineTo(x - r, y);
    c.ellipse(x, y, r, r * FORE, 0, Math.PI, 0, true);
    c.lineTo(x + r, y - h);
    c.closePath();
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 0.8;
    c.stroke();
}

function drawWell(p: PaintCtx, d: SDecor): void {
    const { c } = p;

    const k = d.s || 1;

    const r = 5.2 * k;

    stoneCylinder(p, d.x, d.y, r, 4.5 * k, '#d6cfbc', '#8b8472');
    c.beginPath();
    c.ellipse(d.x, d.y - 4.5 * k, r, r * FORE, 0, 0, TAU);
    c.fillStyle = '#b8b09c';
    c.fill();
    c.stroke();
    c.beginPath();
    c.ellipse(d.x, d.y - 4.5 * k, r * 0.68, r * 0.68 * FORE, 0, 0, TAU);
    c.fillStyle = '#1d3440';
    c.fill();
    c.fillStyle = '#5a3a1e';
    c.fillRect(d.x - r * 0.95, d.y - 12 * k, 1.4, 8 * k);
    c.fillRect(d.x + r * 0.95 - 1.4, d.y - 12 * k, 1.4, 8 * k);
    c.beginPath();
    c.moveTo(d.x - r * 1.3, d.y - 11.5 * k);
    c.lineTo(d.x, d.y - 16 * k);
    c.lineTo(d.x + r * 1.3, d.y - 11.5 * k);
    c.closePath();
    c.fillStyle = '#a4472f';
    c.fill();
    c.stroke();
}

function drawHay(p: PaintCtx, d: SDecor): void {
    const { c } = p;

    const k = d.s || 1;

    const r = 6 * k;

    c.beginPath();
    c.moveTo(d.x - r, d.y);
    c.quadraticCurveTo(d.x - r * 0.9, d.y - r * 1.6, d.x, d.y - r * 1.7);
    c.quadraticCurveTo(d.x + r * 0.9, d.y - r * 1.6, d.x + r, d.y);
    c.ellipse(d.x, d.y, r, r * FORE * 0.8, 0, 0, Math.PI);
    c.closePath();

    const g = c.createLinearGradient(d.x - r, 0, d.x + r, 0);

    g.addColorStop(0, '#e8cf7e');
    g.addColorStop(1, '#b08a3a');
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 0.8;
    c.stroke();
    c.strokeStyle = 'rgba(110,80,20,.5)';

    for (let i = -2; i <= 2; i++) {
        c.beginPath();
        c.moveTo(d.x + i * r * 0.3, d.y - r * 1.5 + Math.abs(i) * r * 0.25);
        c.lineTo(d.x + i * r * 0.42, d.y + r * 0.1);
        c.stroke();
    }
}

function drawBarrels(p: PaintCtx, d: SDecor): void {
    const { c } = p;

    const k = d.s || 1;

    for (const [dx, dy] of [[-2.6, 0], [2.6, 1.2]]) {
        const x = d.x + dx * k;

        const y = d.y + dy * k;

        const r = 2.7 * k;

        const h = 5.4 * k;

        stoneCylinder(p, x, y, r, h, '#b07a45', '#6e4524');
        c.beginPath();
        c.ellipse(x, y - h, r, r * FORE, 0, 0, TAU);
        c.fillStyle = '#c99a62';
        c.fill();
        c.stroke();
        c.fillStyle = '#3a2a1a';
        c.fillRect(x - r, y - h * 0.3, r * 2, 0.8);
        c.fillRect(x - r, y - h * 0.75, r * 2, 0.8);
    }
}

function drawSignpost(p: PaintCtx, d: SDecor): void {
    const { c } = p;

    const k = d.s || 1;

    c.fillStyle = '#5a3a1e';
    c.strokeStyle = INK;
    c.lineWidth = 0.7;
    c.fillRect(d.x - 0.9, d.y - 11 * k, 1.8 * k, 11 * k);
    c.strokeRect(d.x - 0.9, d.y - 11 * k, 1.8 * k, 11 * k);
    c.fillStyle = '#c99a5a';
    c.beginPath();
    c.rect(d.x - 1, d.y - 10.5 * k, 8 * k, 4 * k);
    c.fill();
    c.stroke();
}

function drawGrave(p: PaintCtx, d: SDecor): void {
    const { c } = p;

    const k = d.s || 1;

    c.beginPath();
    c.moveTo(d.x - 2 * k, d.y);
    c.lineTo(d.x - 2 * k, d.y - 5 * k);
    c.arc(d.x, d.y - 5 * k, 2 * k, Math.PI, 0);
    c.lineTo(d.x + 2 * k, d.y);
    c.closePath();
    c.fillStyle = '#b9b5a6';
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 0.7;
    c.stroke();
}

function drawWindmillStanding(p: PaintCtx, d: SDecor): void {
    const { c } = p;

    const k = d.s || 1;

    const rb = 9.5 * k;

    const rt = 6 * k;

    const H = 26 * k;

    const g = c.createLinearGradient(d.x - rb, 0, d.x + rb, 0);

    g.addColorStop(0, '#e6dec6');
    g.addColorStop(0.6, '#b9b09a');
    g.addColorStop(1, '#7c7462');
    c.beginPath();
    c.moveTo(d.x - rb, d.y);
    c.lineTo(d.x - rt, d.y - H);
    c.lineTo(d.x + rt, d.y - H);
    c.lineTo(d.x + rb, d.y);
    c.ellipse(d.x, d.y, rb, rb * FORE, 0, 0, Math.PI);
    c.closePath();
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 1;
    c.stroke();
    c.save();
    c.clip();
    c.strokeStyle = 'rgba(52,46,36,.35)';
    c.lineWidth = 0.7;

    for (let i = 1; i < 6; i++) {
        const y = d.y - (H * i) / 6;

        const r = rb + (rt - rb) * (i / 6);

        c.beginPath();
        c.ellipse(d.x, y, r, r * FORE, 0, 0, Math.PI);
        c.stroke();
    }

    c.restore();
    c.fillStyle = '#3a2a1a';
    c.beginPath();
    c.roundRect(d.x - 2 * k, d.y + rb * FORE * 0.5 - 6 * k, 4 * k, 6 * k, [2 * k, 2 * k, 0, 0]);
    c.fill();

    const capR = rt * 1.25;

    c.beginPath();
    c.ellipse(d.x, d.y - H, capR, capR * FORE, 0, 0, TAU);
    c.fillStyle = '#5a3a24';
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(d.x - capR, d.y - H);
    c.lineTo(d.x, d.y - H - 11 * k);
    c.lineTo(d.x + capR, d.y - H);
    c.quadraticCurveTo(d.x, d.y - H + capR * FORE * 1.1, d.x - capR, d.y - H);
    c.closePath();
    c.fillStyle = '#9b4d30';
    c.fill();
    c.stroke();

    const hx = d.x;

    const hy = d.y - H * 0.8;

    const len = 22 * k;

    c.save();
    c.translate(hx, hy);
    c.rotate(d.a ?? 0.4);

    for (let i = 0; i < 4; i++) {
        c.save();
        c.rotate((i * Math.PI) / 2);
        c.fillStyle = '#6b4c2b';
        c.fillRect(0, -0.8, len, 1.6);
        c.fillStyle = '#ece3c8';
        c.fillRect(rb * 0.45, -len * 0.26, len - rb * 0.55, len * 0.24);
        c.strokeStyle = '#5b4a30';
        c.lineWidth = 0.6;
        c.strokeRect(rb * 0.45, -len * 0.26, len - rb * 0.55, len * 0.24);

        for (let x = rb * 0.45 + 3; x < len; x += 3) {
            c.beginPath();
            c.moveTo(x, -len * 0.26);
            c.lineTo(x, -len * 0.02);
            c.stroke();
        }

        c.restore();
    }

    c.restore();
    circle(c, hx, hy, 2);
    c.fillStyle = '#3a2a1a';
    c.fill();
}

/** Props stood up in the oblique view; wheels and forges keep their flat painter. */
export function drawDecorStanding(p: PaintCtx, d: SDecor): void {
    switch (d.t) {
        case 'windmill':
            return drawWindmillStanding(p, d);
        case 'well':
            return drawWell(p, d);
        case 'hay':
            return drawHay(p, d);
        case 'barrel':
            return drawBarrels(p, d);
        case 'sign':
            return drawSignpost(p, d);
        case 'grave':
            return drawGrave(p, d);
        default:
            return drawDecorItem(p, d);
    }
}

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
