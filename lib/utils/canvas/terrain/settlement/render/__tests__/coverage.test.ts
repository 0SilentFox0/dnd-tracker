import { describe, expect, it, vi } from 'vitest';

import { mockFactory } from '@/lib/utils/canvas/terrain/settlement/__tests__/mock-ctx';
import { createCoverage } from '@/lib/utils/canvas/terrain/settlement/render/coverage';
import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';

const W = 200;

const H = 130;

const WHOLE = { x0: 0, y0: 0, x1: W, y1: H };

function setup() {
    const source = new Uint8ClampedArray(W * H);

    const compute = vi.fn((out: Uint8ClampedArray, { x0, y0, x1, y1 }: DirtyRect) => {
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) out[y * W + x] = source[y * W + x];
    });

    const f = mockFactory();

    return { source, compute, f, cover: createCoverage(W, H, f.createCanvas, compute) };
}

describe('createCoverage', () => {
    it('computes a block when it is asked for, once, and again after a touch', () => {
        const { compute, cover } = setup();

        cover.anyIn({ x0: 10, y0: 10, x1: 20, y1: 20 });
        cover.anyIn({ x0: 30, y0: 30, x1: 64, y1: 64 });
        expect(compute).toHaveBeenCalledTimes(1);
        cover.anyIn(WHOLE);
        expect(compute).toHaveBeenCalledTimes(12);
        cover.touch({ x0: 63, y0: 0, x1: 65, y1: 1 });
        cover.anyIn(WHOLE);
        expect(compute).toHaveBeenCalledTimes(14);
        cover.touch(null);
        cover.anyIn(WHOLE);
        expect(compute).toHaveBeenCalledTimes(26);
    });

    it('takes a rect that goes over the edge', () => {
        const { source, cover } = setup();

        source[W * H - 1] = 9;

        expect(cover.anyIn({ x0: -9, y0: -9, x1: 1, y1: 1 })).toBe(false);
        expect(cover.anyIn({ x0: W - 1, y0: H - 1, x1: W + 50, y1: H + 50 })).toBe(true);
    });

    it('grows its version and redraws its canvas only by blocks that changed', () => {
        const { source, cover, f } = setup();

        source[5] = 200;
        cover.anyIn(WHOLE);
        cover.canvas();

        const puts = () => f.made[0].calls.filter(({ name }) => name === 'putImageData').map(({ args }) => args.slice(1));

        const { version } = cover;

        expect(puts()).toEqual([[0, 0]]);
        cover.touch(null);
        cover.anyIn(WHOLE);
        expect(cover.version).toBe(version);
        source[70 * W + 130] = 1;
        cover.touch(null);
        cover.anyIn(WHOLE);
        expect(cover.version).toBe(version + 1);
        expect(puts()).toEqual([[0, 0], [128, 64]]);
        source[5] = 0;
        cover.touch(null);
        expect(cover.anyIn({ x0: 0, y0: 0, x1: 10, y1: 10 })).toBe(false);
        expect(puts()).toHaveLength(3);
    });
});
