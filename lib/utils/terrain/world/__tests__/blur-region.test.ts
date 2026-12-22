import { describe, expect, it } from 'vitest';

import { blurScissors } from '@/lib/utils/terrain/world/blur-region';

const blur1d = (src: number[], radius: number) =>
    src.map((_, i) => {
        let acc = 0;

        for (let k = -radius; k <= radius; k++) acc += src[Math.min(src.length - 1, Math.max(0, i + k))];

        return acc / (2 * radius + 1);
    });

describe('blurScissors', () => {
    it('covers every output pixel a separable blur can change (down 1)', () => {
        const w = 40;

        const radius = 5;

        const dirty = { x0: 18, y0: 20, x1: 22, y1: 23 };

        const grid = (v: number) =>
            Array.from({ length: w }, (_, y) =>
                Array.from({ length: w }, (_, x) => (x >= dirty.x0 && x < dirty.x1 && y >= dirty.y0 && y < dirty.y1 ? v : 0))
            );

        const run = (g: number[][]) => {
            const mid = g.map((row) => blur1d(row, radius));

            const cols = Array.from({ length: w }, (_, x) =>
                blur1d(
                    mid.map((row) => row[x]),
                    radius
                )
            );

            return Array.from({ length: w }, (_, y) => cols.map((c) => c[y]));
        };

        const a = run(grid(0));

        const b = run(grid(1));

        const { out } = blurScissors(dirty, { w, h: w }, { w, h: w }, { down: 1, radius });

        let changed = 0;

        for (let y = 0; y < w; y++)
            for (let x = 0; x < w; x++)
                if (a[y][x] !== b[y][x]) {
                    changed++;
                    expect(x).toBeGreaterThanOrEqual(out.x0);
                    expect(x).toBeLessThan(out.x1);
                    expect(y).toBeGreaterThanOrEqual(out.y0);
                    expect(y).toBeLessThan(out.y1);
                }

        expect(changed).toBeGreaterThan(0);
    });

    it('mid rect holds every row the vertical pass reads for the output rect', () => {
        const plan = { down: 4, radius: 6 };

        const { mid, out } = blurScissors({ x0: 300, y0: 300, x1: 340, y1: 330 }, { w: 1000, h: 800 }, { w: 250, h: 200 }, plan);

        expect(Math.floor(out.y0 / plan.down) - plan.radius).toBeGreaterThanOrEqual(mid.y0);
        expect(Math.ceil(out.y1 / plan.down) + plan.radius).toBeLessThanOrEqual(mid.y1);
        expect(Math.floor(out.x0 / plan.down)).toBeGreaterThanOrEqual(mid.x0);
        expect(Math.ceil(out.x1 / plan.down)).toBeLessThanOrEqual(mid.x1);
    });

    it('clamps to the target sizes', () => {
        const { mid, out } = blurScissors({ x0: -5, y0: -5, x1: 10, y1: 10 }, { w: 100, h: 80 }, { w: 25, h: 20 }, { down: 4, radius: 3 });

        expect(out).toMatchObject({ x0: 0, y0: 0 });
        expect(mid).toMatchObject({ x0: 0, y0: 0 });
        expect(out.x1).toBeLessThanOrEqual(100);
        expect(mid.y1).toBeLessThanOrEqual(20);
    });
});
