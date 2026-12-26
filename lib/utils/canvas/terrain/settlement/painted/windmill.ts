import { FORE, INK } from '@/lib/utils/canvas/terrain/settlement/painted/oblique';
import { type PaintCtx, TAU } from '@/lib/utils/canvas/terrain/settlement/style';
import type { SDecor } from '@/types/maps/terrain';

export function drawWindmillStanding(p: PaintCtx, d: SDecor): void {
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
    c.beginPath();
    c.arc(hx, hy, 2, 0, TAU);
    c.fillStyle = '#3a2a1a';
    c.fill();
}
