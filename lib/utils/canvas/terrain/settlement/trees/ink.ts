import { hatchPoly, TAU } from '@/lib/utils/canvas/terrain/settlement/style';
import type { TreeBrush, TreePainter } from '@/lib/utils/canvas/terrain/settlement/trees/brush';
import type { STree } from '@/types/maps/terrain';

function outlined({ c, ink, circle, crowns }: TreeBrush, n: number, spread: number, rad: number): void {
    const bl = crowns(n, spread, rad);

    for (const [x, y, rd] of bl) {
        circle(x, y, rd);
        c.fillStyle = '#e6dfb4';
        c.fill();
        c.strokeStyle = ink;
        c.lineWidth = 1.2;
        c.stroke();
    }

    for (const [x, y, rd] of bl.slice(0, -1)) {
        c.beginPath();
        c.arc(x, y, rd * 0.8, 0.1, 1.4);
        c.strokeStyle = ink;
        c.lineWidth = 0.8;
        c.globalAlpha = 0.65;
        c.stroke();
        c.globalAlpha = 1;
    }
}

function pine(b: TreeBrush): void {
    const { c, t, r, ink } = b;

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
    c.strokeStyle = ink;
    c.lineWidth = 1.2;
    c.stroke();
    hatchPoly(c, [[t.x, t.y], [t.x + r, t.y], [t.x + r, t.y + r], [t.x, t.y + r]], 0.8, 2.4, ink, 0.7, 0.55);
}

function poplar(b: TreeBrush): void {
    outlined(b, 4, 0.28, 0.5);
}

function willow(b: TreeBrush): void {
    const { c, t, r, circle, ink } = b;

    circle(t.x, t.y, r);
    c.fillStyle = '#e6dfb4';
    c.fill();
    c.strokeStyle = ink;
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
}

function bush(b: TreeBrush): void {
    outlined(b, 3, 0.5, 0.55);
}

function fruit(b: TreeBrush): void {
    const { c, t, r, jit, circle, ink } = b;

    outlined(b, 4, 0.4, 0.55);
    c.fillStyle = ink;

    for (let i = 0; i < 3; i++) {
        circle(t.x + (jit(i) - 0.5) * r, t.y + (jit(i + 7) - 0.5) * r, 0.8);
        c.fill();
    }
}

function oak(b: TreeBrush): void {
    const { c, t, r, ink } = b;

    outlined(b, 5, 0.42, 0.62);
    c.beginPath();
    c.arc(t.x - r * 0.2, t.y - r * 0.22, r * 0.3, 3.3, 4.9);
    c.strokeStyle = ink;
    c.lineWidth = 0.8;
    c.stroke();
}

export const INK_TREES: Record<STree['sp'], TreePainter> = { oak, birch: oak, pine, poplar, willow, bush, fruit };
