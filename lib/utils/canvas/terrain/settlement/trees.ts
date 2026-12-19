import { hash2, hatchPoly, hsl, type PaintCtx, TAU } from '@/lib/utils/canvas/terrain/settlement/style';
import type { STree } from '@/types/terrain';

export function drawTree(p: PaintCtx, t: STree): void {
    const { c, st, S } = p;

    const r = t.r;

    const j = t.j ?? hash2(t.x, t.y);

    const sp = t.sp || 'oak';

    const jit = (k: number) => hash2(t.x, t.y, k);

    const circle = (x: number, y: number, rad: number) => {
        c.beginPath();
        c.arc(x, y, rad, 0, TAU);
    };

    const blobList = (n: number, spread: number, rad: number): [number, number, number][] => {
        const bl: [number, number, number][] = [];

        for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU + jit(1) * 6;

            const d = r * spread * (0.7 + 0.5 * jit(i + 3));

            bl.push([t.x + Math.cos(a) * d, t.y + Math.sin(a) * d, r * rad * (0.8 + 0.4 * jit(i + 9))]);
        }

        bl.push([t.x, t.y, r * rad * 1.1]);

        return bl;
    };

    if (st === 'c') {
        const blobs = (n: number, spread: number, rad: number, hh: number, ss: number, ll: number, hl: number) => {
            const bl = blobList(n, spread, rad);

            for (const [x, y, rd] of bl) {
                circle(x, y, rd);
                c.fillStyle = hsl(hh, ss, ll - 14);
                c.fill();
                c.strokeStyle = 'rgba(8,28,10,.7)';
                c.lineWidth = 1.1;
                c.stroke();
            }

            for (const [x, y, rd] of bl) {
                circle(x - r * 0.12, y - r * 0.15, rd * 0.72);
                c.fillStyle = hsl(hh, ss + 2, ll);
                c.fill();
            }

            for (const [x, y, rd] of bl) {
                circle(x - r * 0.22, y - r * 0.26, rd * 0.36);
                c.fillStyle = hsl(hh + hl, ss + 6, ll + 11);
                c.fill();
            }

            c.fillStyle = 'rgba(235,245,170,.5)';
            circle(t.x - r * 0.3, t.y - r * 0.36, r * 0.12);
            c.fill();
        };

        if (sp === 'pine') {
            const hh = 150 + j * 30;

            const ll = 20 + jit(2) * 8;

            for (const [k, lay] of [[1, 0], [0.68, 1], [0.4, 2]]) {
                const n = 14;

                c.beginPath();

                for (let i = 0; i < n * 2; i++) {
                    const a = (i / (n * 2)) * TAU + lay * 0.2;

                    const rad = i % 2 ? r * k * 0.5 : r * k * 0.98;

                    c.lineTo(t.x - lay * r * 0.06 + Math.cos(a) * rad, t.y - lay * r * 0.07 + Math.sin(a) * rad);
                }

                c.closePath();
                c.fillStyle = hsl(hh, 34, ll + lay * 7);
                c.fill();

                if (lay === 0) {
                    c.strokeStyle = 'rgba(6,20,12,.75)';
                    c.lineWidth = 1;
                    c.stroke();
                }
            }

            c.fillStyle = hsl(hh + 8, 35, 52);
            circle(t.x - r * 0.2, t.y - r * 0.22, r * 0.1);
            c.fill();

            return;
        }

        if (sp === 'birch') {
            blobs(4, 0.4, 0.5, 92 + j * 14, 32, 44 + jit(5) * 8, 10);
            c.fillStyle = 'rgba(245,245,235,.5)';

            for (let i = 0; i < 3; i++) c.fillRect(t.x + (jit(20 + i) - 0.5) * r, t.y + (jit(30 + i) - 0.5) * r, 1.2, 1.2);

            return;
        }

        if (sp === 'poplar') {
            blobs(4, 0.28, 0.5, 100 + j * 14, 38, 26 + jit(5) * 6, 8);

            return;
        }

        if (sp === 'willow') {
            circle(t.x, t.y, r);
            c.fillStyle = hsl(88 + j * 10, 34, 30);
            c.fill();
            c.strokeStyle = 'rgba(15,35,10,.7)';
            c.lineWidth = 1.1;
            c.stroke();
            c.lineCap = 'round';

            for (let i = 0; i < 26; i++) {
                const a = (i / 26) * TAU + jit(i) * 0.2;

                c.strokeStyle = hsl(80 + jit(i + 40) * 20, 36, 38 + jit(i + 60) * 14);
                c.lineWidth = 1.5;
                c.beginPath();
                c.moveTo(t.x + Math.cos(a) * r * 0.2, t.y + Math.sin(a) * r * 0.2);
                c.quadraticCurveTo(
                    t.x + Math.cos(a + 0.3) * r * 0.7,
                    t.y + Math.sin(a + 0.3) * r * 0.7,
                    t.x + Math.cos(a + 0.1) * r * 0.98,
                    t.y + Math.sin(a + 0.1) * r * 0.98
                );
                c.stroke();
            }

            c.fillStyle = hsl(90, 40, 55);
            circle(t.x - r * 0.2, t.y - r * 0.2, r * 0.15);
            c.fill();

            return;
        }

        if (sp === 'bush') {
            blobs(3, 0.5, 0.55, 95 + j * 30, 36, 32 + jit(3) * 10, 8);

            if (j > 0.7) {
                c.fillStyle = '#f3e8ee';

                for (let i = 0; i < 5; i++) {
                    circle(t.x + (jit(i) - 0.5) * r * 1.4, t.y + (jit(i + 5) - 0.5) * r * 1.4, 0.9);
                    c.fill();
                }
            }

            return;
        }

        if (sp === 'fruit') {
            blobs(4, 0.4, 0.55, 88 + j * 12, 40, 38 + jit(5) * 8, 8);
            c.fillStyle = j > 0.5 ? '#d6392b' : '#f4f0dc';

            for (let i = 0; i < 5; i++) {
                circle(t.x + (jit(i) - 0.5) * r * 1.3, t.y + (jit(i + 7) - 0.5) * r * 1.3, 0.9);
                c.fill();
            }

            return;
        }

        blobs(5, 0.42, 0.62, 78 + j * 38, 30 + jit(4) * 14, 28 + jit(6) * 10, 6);

        return;
    }

    c.lineJoin = 'round';

    const inkBlobs = (n: number, spread: number, rad: number) => {
        const bl = blobList(n, spread, rad);

        for (const [x, y, rd] of bl) {
            circle(x, y, rd);
            c.fillStyle = '#e6dfb4';
            c.fill();
            c.strokeStyle = S.ink;
            c.lineWidth = 1.2;
            c.stroke();
        }

        for (const [x, y, rd] of bl.slice(0, -1)) {
            c.beginPath();
            c.arc(x, y, rd * 0.8, 0.1, 1.4);
            c.strokeStyle = S.ink;
            c.lineWidth = 0.8;
            c.globalAlpha = 0.65;
            c.stroke();
            c.globalAlpha = 1;
        }
    };

    if (sp === 'pine') {
        const n = 12;

        c.beginPath();

        for (let i = 0; i < n * 2; i++) {
            const a = (i / (n * 2)) * TAU;

            const rad = i % 2 ? r * 0.5 : r * 0.98;

            c.lineTo(t.x + Math.cos(a) * rad, t.y + Math.sin(a) * rad);
        }

        c.closePath();
        c.fillStyle = '#d9d6a0';
        c.fill();
        c.strokeStyle = S.ink;
        c.lineWidth = 1.2;
        c.stroke();
        hatchPoly(c, [[t.x, t.y], [t.x + r, t.y], [t.x + r, t.y + r], [t.x, t.y + r]], 0.8, 2.4, S.ink, 0.7, 0.55);

        return;
    }

    if (sp === 'willow') {
        circle(t.x, t.y, r);
        c.fillStyle = '#e6dfb4';
        c.fill();
        c.strokeStyle = S.ink;
        c.lineWidth = 1.2;
        c.stroke();

        for (let i = 0; i < 14; i++) {
            const a = (i / 14) * TAU;

            c.beginPath();
            c.moveTo(t.x + Math.cos(a) * r * 0.3, t.y + Math.sin(a) * r * 0.3);
            c.quadraticCurveTo(
                t.x + Math.cos(a + 0.3) * r * 0.7,
                t.y + Math.sin(a + 0.3) * r * 0.7,
                t.x + Math.cos(a + 0.1) * r * 0.96,
                t.y + Math.sin(a + 0.1) * r * 0.96
            );
            c.lineWidth = 0.8;
            c.stroke();
        }

        return;
    }

    if (sp === 'bush') {
        inkBlobs(3, 0.5, 0.55);

        return;
    }

    if (sp === 'poplar') {
        inkBlobs(4, 0.28, 0.5);

        return;
    }

    if (sp === 'fruit') {
        inkBlobs(4, 0.4, 0.55);
        c.fillStyle = S.ink;

        for (let i = 0; i < 3; i++) {
            circle(t.x + (jit(i) - 0.5) * r, t.y + (jit(i + 7) - 0.5) * r, 0.8);
            c.fill();
        }

        return;
    }

    inkBlobs(5, 0.42, 0.62);
    c.beginPath();
    c.arc(t.x - r * 0.2, t.y - r * 0.22, r * 0.3, 3.3, 4.9);
    c.strokeStyle = S.ink;
    c.lineWidth = 0.8;
    c.stroke();
}
