import { drawCone } from '@/lib/utils/canvas/terrain/settlement/buildings/roofs';
import { drawFountain, haystack } from '@/lib/utils/canvas/terrain/settlement/ground/ground';
import { type PaintCtx, polyPath, TAU } from '@/lib/utils/canvas/terrain/settlement/style';
import { bbox, rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import { hashSeed, mulberry32 } from '@/lib/utils/terrain/settlement/rng';
import type { SDecor, SPoly, SStall } from '@/types/maps/terrain';

export function drawStall(p: PaintCtx, s: SStall): void {
    const { c, st, S } = p;

    const poly = rectCorners(s);

    c.save();
    polyPath(c, poly);

    if (st === 'c') {
        c.fillStyle = '#e8dcc0';
        c.fill();
        c.clip();
        c.translate(s.x, s.y);
        c.rotate(s.a);

        const n = 6;

        for (let i = 0; i < n; i++) {
            c.fillStyle = i % 2 ? s.col : '#efe6cf';
            c.fillRect(-s.w / 2 + (i * s.w) / n, -s.h / 2, s.w / n + 0.3, s.h);
        }

        c.restore();
        c.save();
        c.strokeStyle = 'rgba(20,10,4,.6)';
        c.lineWidth = 0.9;
        polyPath(c, poly);
        c.stroke();
    } else {
        c.fillStyle = '#f6edd2';
        c.fill();
        c.strokeStyle = S.ink;
        c.lineWidth = 1;
        c.stroke();
        c.clip();
        c.translate(s.x, s.y);
        c.rotate(s.a);

        for (let i = 0; i < 6; i += 2) {
            c.fillStyle = 'rgba(69,48,26,.28)';
            c.fillRect(-s.w / 2 + (i * s.w) / 6, -s.h / 2, s.w / 6, s.h);
        }
    }

    c.restore();
}

function drawWheel(p: PaintCtx, d: SDecor): void {
    const { c, st, S } = p;

    c.save();
    c.translate(d.x, d.y);
    c.rotate(d.a ?? 0);

    const slats = () => {
        for (let y = -6; y <= 6; y += 2.4) {
            c.beginPath();
            c.moveTo(-5, y);
            c.lineTo(5, y);
            c.stroke();
        }
    };

    if (st === 'c') {
        c.fillStyle = 'rgba(8,28,38,.3)';
        c.fillRect(-4, -5, 8, 14);
        c.fillStyle = '#6e4f2e';
        c.fillRect(-4, -7, 8, 14);
        c.strokeStyle = '#2a1a0a';
        c.lineWidth = 1;
        c.strokeRect(-4, -7, 8, 14);
        slats();
        c.fillStyle = 'rgba(255,255,255,.4)';

        for (let i = 0; i < 4; i++) c.fillRect(5 + i * 3, -6 + i * 3, 3, 1);
    } else {
        c.fillStyle = '#efe3c3';
        c.strokeStyle = S.ink;
        c.lineWidth = 1.2;
        c.fillRect(-4, -7, 8, 14);
        c.strokeRect(-4, -7, 8, 14);
        slats();
    }

    c.restore();
}

function drawWindmill(p: PaintCtx, d: SDecor): void {
    const { c, st, S } = p;

    const r = 9.5;

    c.save();

    if (st === 'c') {
        c.fillStyle = 'rgba(10,5,0,.36)';
        c.beginPath();
        c.ellipse(d.x + 5, d.y + 7, r + 2, r, 0, 0, TAU);
        c.fill();
        c.beginPath();
        c.arc(d.x, d.y, r, 0, TAU);
        c.fillStyle = '#b9b09c';
        c.fill();
        c.strokeStyle = '#2d261c';
        c.lineWidth = 1.2;
        c.stroke();
        drawCone(p, d.x, d.y, r - 1.5, 'shingle');
        c.translate(d.x, d.y);
        c.rotate(d.a ?? 0);

        for (let i = 0; i < 4; i++) {
            c.save();
            c.rotate((i * Math.PI) / 2);
            c.fillStyle = 'rgba(10,5,0,.25)';
            c.fillRect(r * 0.7 + 2, -1.6 + 3, 26, 5);
            c.fillStyle = '#6b4c2b';
            c.fillRect(r * 0.7, -0.8, 26, 1.6);
            c.fillStyle = '#e8dfc6';
            c.fillRect(r * 0.7 + 6, -4.6, 19, 4.2);
            c.strokeStyle = '#5b4a30';
            c.lineWidth = 0.7;
            c.strokeRect(r * 0.7 + 6, -4.6, 19, 4.2);

            for (let x = r * 0.7 + 9; x < r * 0.7 + 25; x += 3) {
                c.beginPath();
                c.moveTo(x, -4.6);
                c.lineTo(x, -0.4);
                c.stroke();
            }

            c.restore();
        }

        c.beginPath();
        c.arc(0, 0, 2, 0, TAU);
        c.fillStyle = '#3a2a16';
        c.fill();
    } else {
        c.beginPath();
        c.arc(d.x, d.y, r, 0, TAU);
        c.fillStyle = '#f0e4c6';
        c.fill();
        c.strokeStyle = S.ink;
        c.lineWidth = 1.5;
        c.stroke();
        drawCone(p, d.x, d.y, r - 1.5, 'shingle');
        c.translate(d.x, d.y);
        c.rotate(d.a ?? 0);

        for (let i = 0; i < 4; i++) {
            c.save();
            c.rotate((i * Math.PI) / 2);
            c.fillStyle = '#f6eed6';
            c.fillRect(r * 0.7 + 6, -4.6, 19, 4.2);
            c.strokeRect(r * 0.7 + 6, -4.6, 19, 4.2);
            c.beginPath();
            c.moveTo(r * 0.7, 0);
            c.lineTo(r * 0.7 + 26, 0);
            c.stroke();
            c.restore();
        }
    }

    c.restore();
}

function drawSign(p: PaintCtx, d: SDecor): void {
    const { c, st, S } = p;

    c.save();
    c.translate(d.x, d.y);
    c.rotate(d.a ?? 0);

    if (st === 'c') {
        c.fillStyle = 'rgba(0,0,0,.25)';
        c.fillRect(0.8, 1, 6, 3);
        c.fillStyle = '#5a3d22';
        c.fillRect(0, -0.6, 6, 1.2);
        c.fillStyle = '#d9b34a';
        c.fillRect(3.2, 0.6, 3.6, 3);
        c.strokeStyle = '#2d1c0c';
        c.lineWidth = 0.6;
        c.strokeRect(3.2, 0.6, 3.6, 3);
    } else {
        c.fillStyle = '#f6eed6';
        c.strokeStyle = S.ink;
        c.lineWidth = 0.8;
        c.fillRect(0, -0.6, 6, 1.2);
        c.fillRect(3.2, 0.6, 3.6, 3);
        c.strokeRect(3.2, 0.6, 3.6, 3);
    }

    c.restore();
}

function drawBarrel(p: PaintCtx, d: SDecor): void {
    const { c, st, S } = p;

    c.save();

    if (st === 'c') {
        c.fillStyle = 'rgba(0,0,0,.28)';
        c.beginPath();
        c.arc(d.x + 1, d.y + 1.4, 2.7, 0, TAU);
        c.fill();
        c.fillStyle = '#7a5430';
        c.beginPath();
        c.arc(d.x, d.y, 2.6, 0, TAU);
        c.fill();
        c.strokeStyle = '#2d1c0c';
        c.lineWidth = 0.7;
        c.stroke();
        c.strokeStyle = '#b88a52';
        c.beginPath();
        c.arc(d.x, d.y, 1.3, 0, TAU);
        c.stroke();
    } else {
        c.fillStyle = '#f6eed6';
        c.strokeStyle = S.ink;
        c.lineWidth = 0.9;
        c.beginPath();
        c.arc(d.x, d.y, 2.6, 0, TAU);
        c.fill();
        c.stroke();
        c.beginPath();
        c.arc(d.x, d.y, 1.2, 0, TAU);
        c.stroke();
    }

    c.restore();
}

function drawForge(p: PaintCtx, d: SDecor): void {
    const { c, st, S } = p;

    c.save();
    c.translate(d.x, d.y);
    c.rotate(d.a ?? 0);

    if (st === 'c') {
        c.fillStyle = 'rgba(0,0,0,.3)';
        c.fillRect(-3.4, -1.4, 8, 5);
        c.fillStyle = '#4a4a50';
        c.fillRect(-4, -2.5, 8, 5);
        c.strokeStyle = '#17171a';
        c.lineWidth = 0.8;
        c.strokeRect(-4, -2.5, 8, 5);
        c.fillStyle = '#e8803a';
        c.beginPath();
        c.arc(7.4, 0, 2.3, 0, TAU);
        c.fill();
        c.fillStyle = '#ffd27a';
        c.beginPath();
        c.arc(7.4, 0, 1, 0, TAU);
        c.fill();
    } else {
        c.fillStyle = '#f6eed6';
        c.strokeStyle = S.ink;
        c.lineWidth = 0.9;
        c.fillRect(-4, -2.5, 8, 5);
        c.strokeRect(-4, -2.5, 8, 5);
        c.beginPath();
        c.arc(7.4, 0, 2.2, 0, TAU);
        c.fill();
        c.stroke();
    }

    c.restore();
}

function drawGrave(p: PaintCtx, d: SDecor): void {
    const { c, st, S } = p;

    c.save();
    c.translate(d.x, d.y);
    c.rotate(d.a ?? 0);
    c.fillStyle = st === 'c' ? '#bdb6a4' : '#f0e4c6';
    c.strokeStyle = st === 'c' ? '#3d352a' : S.ink;
    c.lineWidth = 0.8;
    c.fillRect(-1.6, -2.4, 3.2, 4.8);
    c.strokeRect(-1.6, -2.4, 3.2, 4.8);
    c.restore();
}

export function drawDecorItem(p: PaintCtx, d: SDecor): void {
    const { c } = p;

    switch (d.t) {
        case 'grave':
            return drawGrave(p, d);
        case 'well':
            return drawFountain(p, d.x, d.y, 6 * (d.s || 1));
        case 'hay':
            return haystack(p, d.x, d.y);
        case 'wheel':
            return drawWheel(p, d);
        case 'sign':
            return drawSign(p, d);
        case 'barrel':
            return drawBarrel(p, d);
        case 'forge':
            return drawForge(p, d);
        case 'windmill': {
            if (!d.s || d.s === 1) return drawWindmill(p, d);

            c.save();
            c.translate(d.x, d.y);
            c.scale(d.s, d.s);
            c.translate(-d.x, -d.y);
            drawWindmill(p, d);
            c.restore();
        }
    }
}

export function drawUPlaza(p: PaintCtx, pl: SPoly): void {
    const { c, st, S } = p;

    const poly = pl.poly;

    polyPath(c, poly);
    c.fillStyle = S.plaza;
    c.fill();

    if (st === 'c') {
        const r = mulberry32(hashSeed(`${Math.round(poly[0][0])},${Math.round(poly[0][1])}`));

        c.save();
        polyPath(c, poly);
        c.clip();

        const [x0, y0, x1, y1] = bbox(poly);

        for (let i = 0; i < 900; i++) {
            c.fillStyle = r() < 0.5 ? 'rgba(80,68,48,.2)' : 'rgba(255,250,230,.3)';
            c.fillRect(x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), 2.4, 1.8);
        }

        c.restore();
    }

    c.strokeStyle = st === 'c' ? '#5f523e' : S.ink;
    c.lineWidth = 1.6;
    polyPath(c, poly);
    c.stroke();
}
