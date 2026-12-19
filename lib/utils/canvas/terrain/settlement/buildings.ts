import { drawApse, drawChimney, drawCone, drawDormer, drawRoofPart } from '@/lib/utils/canvas/terrain/settlement/roofs';
import { type PaintCtx, patMatrix, polyPath, TAU } from '@/lib/utils/canvas/terrain/settlement/style';
import { rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import { partsOf } from '@/lib/utils/terrain/settlement/parts';
import type { SBuilding } from '@/types/terrain';

export function drawDome(p: PaintCtx, b: SBuilding): void {
    const { c, st, S } = p;

    const x = b.x;

    const y = b.y;

    const r = b.r ?? 17;

    const disc = (cx: number, cy: number, rad: number) => {
        c.beginPath();
        c.arc(cx, cy, rad, 0, TAU);
    };

    c.save();

    if (st === 'c') {
        c.fillStyle = '#8f8878';
        disc(x, y, r + 2);
        c.fill();
        c.strokeStyle = '#2d261c';
        c.lineWidth = 1.2;
        c.stroke();

        for (let i = 0; i < 4; i++) {
            const a = (i * Math.PI) / 2 + Math.PI / 4;

            c.fillStyle = '#a49d8c';
            disc(x + Math.cos(a) * (r + 1), y + Math.sin(a) * (r + 1), 4.2);
            c.fill();
            c.stroke();
            drawCone(p, x + Math.cos(a) * (r + 1), y + Math.sin(a) * (r + 1), 3.4, 'slate');
        }

        disc(x, y, r - 1);
        c.save();
        c.clip();

        const pat = p.tex.pat.lead;

        if (pat) {
            pat.setTransform(patMatrix(x, y, 0, 0.12));
            c.fillStyle = pat;
        } else {
            c.fillStyle = '#5d8a86';
        }

        c.fillRect(x - r, y - r, 2 * r, 2 * r);

        const g = c.createRadialGradient(x - r * 0.4, y - r * 0.45, 1, x, y, r * 1.05);

        g.addColorStop(0, 'rgba(255,250,220,.55)');
        g.addColorStop(0.45, 'rgba(255,255,255,0)');
        g.addColorStop(1, 'rgba(10,20,30,.55)');
        c.fillStyle = g;
        c.fillRect(x - r, y - r, 2 * r, 2 * r);
        c.strokeStyle = 'rgba(10,30,30,.45)';
        c.lineWidth = 0.8;

        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * TAU;

            c.beginPath();
            c.moveTo(x + Math.cos(a) * r * 0.12, y + Math.sin(a) * r * 0.12);
            c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
            c.stroke();
        }

        c.restore();
        disc(x, y, r - 1);
        c.strokeStyle = '#1a1410';
        c.lineWidth = 1.3;
        c.stroke();
        c.fillStyle = '#d9c27a';
        disc(x, y, 2.4);
        c.fill();
        c.strokeStyle = '#4a3a14';
        c.lineWidth = 0.8;
        c.stroke();
    } else {
        c.fillStyle = '#f0e4c6';
        c.strokeStyle = S.ink;
        c.lineWidth = 1.6;
        disc(x, y, r + 2);
        c.fill();
        c.stroke();

        for (let i = 0; i < 4; i++) {
            const a = (i * Math.PI) / 2 + Math.PI / 4;

            disc(x + Math.cos(a) * (r + 1), y + Math.sin(a) * (r + 1), 3.6);
            c.fill();
            c.stroke();
        }

        disc(x, y, r - 1);
        c.fillStyle = '#f6edd2';
        c.fill();
        c.stroke();
        c.save();
        disc(x, y, r - 1);
        c.clip();
        c.fillStyle = 'rgba(69,48,26,.2)';
        disc(x + r * 0.55, y + r * 0.55, r * 1.1);
        c.fill();
        c.strokeStyle = S.ink;
        c.lineWidth = 0.8;

        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * TAU;

            c.beginPath();
            c.moveTo(x + Math.cos(a) * r * 0.12, y + Math.sin(a) * r * 0.12);
            c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
            c.stroke();
        }

        c.restore();
        disc(x, y, 2.2);
        c.fillStyle = '#f0e4c6';
        c.fill();
        c.stroke();
    }

    c.restore();
}

export function drawButt(p: PaintCtx, b: { x: number; y: number; w: number; h: number; a: number }): void {
    const { c, st, S } = p;

    polyPath(c, rectCorners({ x: b.x, y: b.y, w: b.w, h: b.h, a: b.a }));

    if (st === 'c') {
        c.fillStyle = '#a8a090';
        c.fill();
        c.strokeStyle = '#2d261c';
        c.lineWidth = 0.8;
        c.stroke();
    } else {
        c.fillStyle = '#f0e4c6';
        c.fill();
        c.strokeStyle = S.ink;
        c.lineWidth = 0.9;
        c.stroke();
    }
}

export function drawPillars(p: PaintCtx, b: SBuilding): void {
    const { c, st, S } = p;

    const ca = Math.cos(b.a);

    const sa = Math.sin(b.a);

    for (const sd of [-1, 1]) {
        for (let u = -b.w / 2 + 2; u <= b.w / 2 - 1; u += 5) {
            const ly = sd * (b.h / 2 + 1.2);

            const x = b.x + u * ca - ly * sa;

            const y = b.y + u * sa + ly * ca;

            if (st === 'c') {
                c.fillStyle = 'rgba(0,0,0,.3)';
                c.beginPath();
                c.arc(x + 1.4, y + 1.8, 1.5, 0, TAU);
                c.fill();
                c.fillStyle = '#bdb5a2';
                c.beginPath();
                c.arc(x, y, 1.5, 0, TAU);
                c.fill();
                c.strokeStyle = '#2d261c';
                c.lineWidth = 0.6;
                c.stroke();
            } else {
                c.fillStyle = '#f6eed6';
                c.beginPath();
                c.arc(x, y, 1.5, 0, TAU);
                c.fill();
                c.strokeStyle = S.ink;
                c.lineWidth = 0.8;
                c.stroke();
            }
        }
    }
}

export function drawKeepTop(p: PaintCtx, b: SBuilding): void {
    const { c, st, S } = p;

    const poly = rectCorners(b);

    polyPath(c, poly);

    if (st === 'c') {
        const pat = p.tex.pat.stone;

        c.save();

        if (pat) {
            pat.setTransform(patMatrix(b.x, b.y, (b.a * 180) / Math.PI, 0.13));
            c.fillStyle = pat;
        } else {
            c.fillStyle = '#9a968a';
        }

        c.fill();
        c.clip();
        c.fillStyle = 'rgba(255,235,190,.15)';
        c.fillRect(b.x - 40, b.y - 40, 80, 80);
        c.restore();
        polyPath(c, rectCorners(b, -4.5));
        c.strokeStyle = 'rgba(0,0,0,.35)';
        c.lineWidth = 3;
        c.stroke();

        c.save();
        polyPath(c, rectCorners(b, -1.5));
        c.setLineDash([2.6, 2.2]);
        c.lineWidth = 3.2;
        c.strokeStyle = '#2d261c';
        c.stroke();
        c.lineWidth = 2.1;
        c.strokeStyle = '#cfc8b6';
        c.stroke();
        c.restore();
        polyPath(c, poly);
        c.strokeStyle = '#241d16';
        c.lineWidth = 1.3;
        c.stroke();

        return;
    }

    c.fillStyle = '#f0e4c6';
    c.fill();
    c.strokeStyle = S.ink;
    c.lineWidth = 1.6;
    c.stroke();
    polyPath(c, rectCorners(b, -1.5));
    c.setLineDash([2.6, 2.2]);
    c.lineWidth = 2.6;
    c.stroke();
    c.setLineDash([]);
}

export function drawBuilding(p: PaintCtx, b: SBuilding): void {
    const { c, st, S } = p;

    if (b.kind === 'dome') {
        drawDome(p, b);

        return;
    }

    for (const q of b.pre ?? []) if (q.t === 'butt') drawButt(p, q);

    if (b.kind === 'keep') {
        drawKeepTop(p, b);

        const inner = { ...b, w: b.w - 14, h: b.h - 14, hip: true, rk: 'slate' as const };

        drawRoofPart(p, inner, { ...b, rk: 'slate' });

        for (const q of rectCorners(b, -2)) drawCone(p, q[0], q[1], 6.4, 'slate');

        return;
    }

    const parts = partsOf(b);

    for (const q of parts) drawRoofPart(p, q, b);

    if (parts.length && !b.parts) {
        drawChimney(p, parts[0], b);

        if (b.chim2) drawChimney(p, parts[0], { ...b, chimS: [-b.chimS[0] as 1 | -1, -b.chimS[1] as 1 | -1] });

        if (b.dorm) drawDormer(p, b, parts[0]);
    }

    for (const q of b.post ?? []) {
        if (q.t === 'apse') drawApse(p, q);

        if (q.t === 'cone') drawCone(p, q.x, q.y, q.r, q.rk);
    }

    if (b.pillars) drawPillars(p, b);

    if (b.awning) {
        const f = b.awning.f;

        const x0 = f > 0 ? b.w / 2 : -b.w / 2 - 3.2;

        const hh = b.h - 2;

        const n = 4;

        c.save();
        c.translate(b.x, b.y);
        c.rotate(b.a);

        for (let i = 0; i < n; i++) {
            c.fillStyle = st === 'c' ? (i % 2 ? b.awning.col : '#efe6cf') : i % 2 ? 'rgba(69,48,26,.28)' : '#f6edd2';
            c.fillRect(x0, -hh / 2 + (i * hh) / n, 3.2, hh / n + 0.2);
        }

        c.strokeStyle = st === 'c' ? 'rgba(20,10,4,.6)' : S.ink;
        c.lineWidth = 0.7;
        c.strokeRect(x0, -hh / 2, 3.2, hh);
        c.restore();
    }
}
