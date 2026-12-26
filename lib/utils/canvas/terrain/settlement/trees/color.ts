import { hsl, TAU } from '@/lib/utils/canvas/terrain/settlement/style';
import type { TreeBrush, TreePainter } from '@/lib/utils/canvas/terrain/settlement/trees/brush';
import type { STree } from '@/types/maps/terrain';

interface Leaves {
    /** How many crowns, how far from the trunk and how big, in tree radii. */
    n: number;
    spread: number;
    rad: number;
    h: number;
    s: number;
    l: number;
    /** Hue shift of the lit side. */
    lit: number;
}

function leaves({ c, t, r, circle, crowns }: TreeBrush, { n, spread, rad, h, s, l, lit }: Leaves): void {
    const bl = crowns(n, spread, rad);

    for (const [x, y, rd] of bl) {
        circle(x, y, rd);
        c.fillStyle = hsl(h, s, l - 14);
        c.fill();
        c.strokeStyle = 'rgba(8,28,10,.7)';
        c.lineWidth = 1.1;
        c.stroke();
    }

    for (const [x, y, rd] of bl) {
        circle(x - r * 0.12, y - r * 0.15, rd * 0.72);
        c.fillStyle = hsl(h, s + 2, l);
        c.fill();
    }

    for (const [x, y, rd] of bl) {
        circle(x - r * 0.22, y - r * 0.26, rd * 0.36);
        c.fillStyle = hsl(h + lit, s + 6, l + 11);
        c.fill();
    }

    c.fillStyle = 'rgba(235,245,170,.5)';
    circle(t.x - r * 0.3, t.y - r * 0.36, r * 0.12);
    c.fill();
}

function pine(b: TreeBrush): void {
    const { c, t, r, j, jit, circle } = b;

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
}

function birch(b: TreeBrush): void {
    const { c, t, r, j, jit } = b;

    leaves(b, { n: 4, spread: 0.4, rad: 0.5, h: 92 + j * 14, s: 32, l: 44 + jit(5) * 8, lit: 10 });
    c.fillStyle = 'rgba(245,245,235,.5)';

    for (let i = 0; i < 3; i++) c.fillRect(t.x + (jit(20 + i) - 0.5) * r, t.y + (jit(30 + i) - 0.5) * r, 1.2, 1.2);
}

function poplar(b: TreeBrush): void {
    const { j, jit } = b;

    leaves(b, { n: 4, spread: 0.28, rad: 0.5, h: 100 + j * 14, s: 38, l: 26 + jit(5) * 6, lit: 8 });
}

function willow(b: TreeBrush): void {
    const { c, t, r, j, jit, circle } = b;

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
}

function bush(b: TreeBrush): void {
    const { c, t, r, j, jit, circle } = b;

    leaves(b, { n: 3, spread: 0.5, rad: 0.55, h: 95 + j * 30, s: 36, l: 32 + jit(3) * 10, lit: 8 });

    if (j > 0.7) {
        c.fillStyle = '#f3e8ee';

        for (let i = 0; i < 5; i++) {
            circle(t.x + (jit(i) - 0.5) * r * 1.4, t.y + (jit(i + 5) - 0.5) * r * 1.4, 0.9);
            c.fill();
        }
    }
}

function fruit(b: TreeBrush): void {
    const { c, t, r, j, jit, circle } = b;

    leaves(b, { n: 4, spread: 0.4, rad: 0.55, h: 88 + j * 12, s: 40, l: 38 + jit(5) * 8, lit: 8 });
    c.fillStyle = j > 0.5 ? '#d6392b' : '#f4f0dc';

    for (let i = 0; i < 5; i++) {
        circle(t.x + (jit(i) - 0.5) * r * 1.3, t.y + (jit(i + 7) - 0.5) * r * 1.3, 0.9);
        c.fill();
    }
}

function oak(b: TreeBrush): void {
    const { j, jit } = b;

    leaves(b, { n: 5, spread: 0.42, rad: 0.62, h: 78 + j * 38, s: 30 + jit(4) * 14, l: 28 + jit(6) * 10, lit: 6 });
}

export const COLOR_TREES: Record<STree['sp'], TreePainter> = { oak, pine, birch, poplar, willow, bush, fruit };
