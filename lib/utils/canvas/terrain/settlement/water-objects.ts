import { hsl, type PaintCtx, TAU } from '@/lib/utils/canvas/terrain/settlement/style';
import type { SBoat, SBridge, SDock } from '@/types/maps/terrain';

export function drawBridge(p: PaintCtx, b: SBridge): void {
    const { c, st, S } = p;

    const L = b.l;

    const Wd = b.w;

    c.save();
    c.translate(b.x, b.y);
    c.rotate(b.a);

    if (st === 'c') {
        c.fillStyle = 'rgba(10,30,40,.32)';
        c.fillRect(-L / 2 + 4, -Wd / 2 + 5, L, Wd);
        c.fillStyle = '#a79a80';
        c.strokeStyle = '#3d352a';
        c.lineWidth = 1.3;
        c.fillRect(-L / 2, -Wd / 2, L, Wd);
        c.strokeStyle = 'rgba(60,50,35,.35)';
        c.lineWidth = 1;

        for (let x = -L / 2 + 4; x < L / 2; x += 5) {
            c.beginPath();
            c.moveTo(x, -Wd / 2);
            c.lineTo(x, Wd / 2);
            c.stroke();
        }

        c.fillStyle = '#cfc4a8';
        c.fillRect(-L / 2, -Wd / 2 - 2.5, L, 3.2);
        c.fillRect(-L / 2, Wd / 2 - 0.7, L, 3.2);
        c.strokeStyle = '#3d352a';
        c.lineWidth = 1.1;
        c.strokeRect(-L / 2, -Wd / 2 - 2.5, L, 3.2);
        c.strokeRect(-L / 2, Wd / 2 - 0.7, L, 3.2);
        c.strokeRect(-L / 2, -Wd / 2, L, Wd);
    } else {
        c.fillStyle = '#efe3c3';
        c.strokeStyle = S.ink;
        c.lineWidth = 1.6;
        c.fillRect(-L / 2, -Wd / 2, L, Wd);
        c.strokeRect(-L / 2, -Wd / 2, L, Wd);
        c.lineWidth = 0.9;

        for (let x = -L / 2 + 5; x < L / 2; x += 5) {
            c.beginPath();
            c.moveTo(x, -Wd / 2);
            c.lineTo(x, Wd / 2);
            c.stroke();
        }

        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(-L / 2, -Wd / 2 - 3);
        c.lineTo(L / 2, -Wd / 2 - 3);
        c.moveTo(-L / 2, Wd / 2 + 3);
        c.lineTo(L / 2, Wd / 2 + 3);
        c.stroke();
    }

    c.restore();
}

export function drawDock(p: PaintCtx, d: SDock): void {
    const { c, st, S } = p;

    const { a, b } = d;

    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);

    const Wd = d.w;

    c.save();
    c.translate(a[0], a[1]);
    c.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));

    if (st === 'c') {
        c.fillStyle = 'rgba(8,28,38,.35)';
        c.fillRect(3, -Wd / 2 + 4, L, Wd);
        c.fillStyle = '#8c6b45';
        c.fillRect(0, -Wd / 2, L, Wd);
        c.strokeStyle = 'rgba(40,24,10,.6)';
        c.lineWidth = 0.9;

        for (let x = 3; x < L; x += 3.2) {
            c.beginPath();
            c.moveTo(x, -Wd / 2);
            c.lineTo(x, Wd / 2);
            c.stroke();
        }

        c.strokeStyle = '#2e1f10';
        c.lineWidth = 1.2;
        c.strokeRect(0, -Wd / 2, L, Wd);

        for (let x = 4; x < L; x += 13) {
            for (const sd of [-1, 1]) {
                c.fillStyle = '#4a3520';
                c.beginPath();
                c.arc(x, sd * (Wd / 2 + 0.2), 1.6, 0, TAU);
                c.fill();
                c.fillStyle = '#9d7c52';
                c.beginPath();
                c.arc(x - 0.4, sd * (Wd / 2 + 0.2) - 0.4, 0.8, 0, TAU);
                c.fill();
            }
        }
    } else {
        c.fillStyle = '#efe3c3';
        c.strokeStyle = S.ink;
        c.lineWidth = 1.4;
        c.fillRect(0, -Wd / 2, L, Wd);
        c.strokeRect(0, -Wd / 2, L, Wd);
        c.lineWidth = 0.8;

        for (let x = 3; x < L; x += 3.2) {
            c.beginPath();
            c.moveTo(x, -Wd / 2);
            c.lineTo(x, Wd / 2);
            c.stroke();
        }

        for (let x = 4; x < L; x += 13) {
            for (const sd of [-1, 1]) {
                c.beginPath();
                c.arc(x, sd * (Wd / 2 + 0.2), 1.4, 0, TAU);
                c.fillStyle = S.ink;
                c.fill();
            }
        }
    }

    c.restore();
}

function drawShip(p: PaintCtx, b: SBoat): void {
    const { c, st, S } = p;

    const col = st === 'c';

    const L = b.len;

    const Wd = L * 0.3;

    c.fillStyle = 'rgba(8,28,38,.35)';
    c.beginPath();
    c.ellipse(4, 5, L * 0.52, Wd * 0.58, 0, 0, TAU);
    c.fill();

    const hull = () => {
        c.beginPath();
        c.moveTo(-L / 2, -Wd * 0.38);
        c.quadraticCurveTo(-L / 2 - 2, 0, -L / 2, Wd * 0.38);
        c.lineTo(L * 0.18, Wd / 2);
        c.quadraticCurveTo(L * 0.45, Wd * 0.3, L / 2 + 4, 0);
        c.quadraticCurveTo(L * 0.45, -Wd * 0.3, L * 0.18, -Wd / 2);
        c.closePath();
    };

    hull();
    c.fillStyle = col ? '#5e4328' : '#efe3c3';
    c.fill();
    c.strokeStyle = col ? '#1f140a' : S.ink;
    c.lineWidth = 1.4;
    c.stroke();
    c.save();
    c.scale(0.86, 0.78);
    hull();
    c.fillStyle = col ? '#a8834f' : '#f6eed6';
    c.fill();
    c.clip();
    c.strokeStyle = col ? 'rgba(50,30,10,.5)' : S.ink;
    c.lineWidth = 0.8;

    for (let x = -L / 2; x < L / 2 + 4; x += 2.6) {
        c.beginPath();
        c.moveTo(x, -Wd);
        c.lineTo(x, Wd);
        c.stroke();
    }

    c.restore();

    for (const mx of [-L * 0.22, L * 0.1]) {
        c.fillStyle = col ? 'rgba(0,0,0,.2)' : 'rgba(69,48,26,.15)';
        c.beginPath();
        c.ellipse(mx + 3, 3, 3.5, Wd * 0.46, 0.1, 0, TAU);
        c.fill();
        c.beginPath();
        c.ellipse(mx, 0, 3.8, Wd * 0.46, 0, 0, TAU);
        c.fillStyle = col ? '#efe8d4' : '#f6eed6';
        c.fill();
        c.strokeStyle = col ? '#6b604a' : S.ink;
        c.lineWidth = 1;
        c.stroke();
        c.beginPath();
        c.arc(mx, 0, 1.6, 0, TAU);
        c.fillStyle = col ? '#3a2a16' : S.ink;
        c.fill();
    }

    c.fillStyle = col ? '#b03a2e' : S.ink;
    c.fillRect(L * 0.1 - 0.8, -Wd * 0.5, 1.6, Wd);
}

function drawRowboat(p: PaintCtx, b: SBoat): void {
    const { c, st, S } = p;

    const col = st === 'c';

    const L = b.len;

    const Wd = L * 0.34;

    const hue = b.hue ?? 0;

    c.fillStyle = 'rgba(8,28,38,.32)';
    c.beginPath();
    c.ellipse(2.5, 3.2, L * 0.52, Wd * 0.55, 0, 0, TAU);
    c.fill();

    const hull = (k: number) => {
        c.beginPath();
        c.moveTo((-L / 2) * k, 0);
        c.quadraticCurveTo(-L * 0.12 * k, (-Wd / 2) * k, (L / 2) * k, 0);
        c.quadraticCurveTo(-L * 0.12 * k, (Wd / 2) * k, (-L / 2) * k, 0);
        c.closePath();
    };

    hull(1);
    c.fillStyle = col ? hsl(24 + (hue % 20), 38, 30) : '#efe3c3';
    c.fill();
    c.strokeStyle = col ? '#1f140a' : S.ink;
    c.lineWidth = 1.1;
    c.stroke();
    hull(0.78);
    c.fillStyle = col ? hsl(32, 40, 52) : '#f6eed6';
    c.fill();
    c.stroke();
    c.strokeStyle = col ? 'rgba(40,24,10,.6)' : S.ink;
    c.lineWidth = 0.8;

    for (const x of [-L * 0.14, L * 0.08]) {
        c.beginPath();
        c.moveTo(x, -Wd * 0.3);
        c.lineTo(x, Wd * 0.3);
        c.stroke();
    }

    if (!b.sail) return;

    c.fillStyle = col ? 'rgba(0,0,0,.18)' : 'rgba(69,48,26,.15)';
    c.beginPath();
    c.ellipse(4, 3, L * 0.3, 2.6, 0.12, 0, TAU);
    c.fill();
    c.beginPath();
    c.ellipse(0, 0, L * 0.3, 2.6, 0.12, 0, TAU);
    c.fillStyle = col ? hsl(hue, hue % 2 ? 45 : 10, hue % 2 ? 60 : 88) : '#f6eed6';
    c.fill();
    c.strokeStyle = col ? '#5a4a30' : S.ink;
    c.lineWidth = 0.9;
    c.stroke();
    c.beginPath();
    c.arc(0, 0, 1.3, 0, TAU);
    c.fillStyle = col ? '#3a2a16' : S.ink;
    c.fill();
}

export function drawBoat(p: PaintCtx, b: SBoat): void {
    const { c } = p;

    c.save();
    c.translate(b.x, b.y);
    c.rotate(b.a);

    if (b.ship) drawShip(p, b);
    else drawRowboat(p, b);

    c.restore();
}
