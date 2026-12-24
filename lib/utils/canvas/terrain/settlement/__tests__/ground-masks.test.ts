import { describe, expect, it } from 'vitest';

import { getMaterial } from '@/lib/constants/terrain';
import { mockFactory } from '@/lib/utils/canvas/terrain/settlement/__tests__/mock-ctx';
import { groundAlpha, groundWaterExtra, settlementGround } from '@/lib/utils/canvas/terrain/settlement/ground-masks';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { hashSeed, makeNoise, mulberry32 } from '@/lib/utils/terrain/settlement/rng';
import { emptyLocationScene } from '@/lib/utils/terrain/settlement/scene';

const noise = makeNoise(mulberry32(hashSeed('t')));

const W = 40;

const maskWith = (fill: (x: number, y: number) => number, channel = 0) => {
    const m = new Uint8ClampedArray(W * W * 4);

    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) m[(y * W + x) * 4 + channel] = fill(x, y);

    return m;
};

describe('groundAlpha', () => {
    it('is fully opaque inside, transparent outside and ragged along a straight edge', () => {
        const a = groundAlpha(
            maskWith((x) => Math.round(Math.min(1, Math.max(0, (24 - x) / 8)) * 255)),
            W,
            W,
            0,
            noise
        );

        expect(a[10 * W + 5]).toBe(255);
        expect(a[10 * W + 35]).toBe(0);

        const edge = Array.from({ length: W }, (_, y) => a[y * W + 20]);

        const mean = edge.reduce((s, v) => s + v, 0) / W;

        const variance = edge.reduce((s, v) => s + (v - mean) ** 2, 0) / W;

        expect(variance).toBeGreaterThan(0);
    });

    it('reads the requested channel only', () => {
        const a = groundAlpha(maskWith(() => 255, 2), W, W, 0, noise);

        expect(a.every((v) => v === 0)).toBe(true);
    });
});

describe('settlementGround', () => {
    const scene = () => ({ ...emptyLocationScene({ w: 1400, h: 1000 }, 3), materials: ['cobble', 'river'] });

    it('without painted masks paints nothing and has no water', () => {
        const set = createMaskSet(W, W, 1);

        const f = mockFactory();

        const g = settlementGround(scene(), set, new Map(), 'color', f.createCanvas);

        const out = f.createCanvas(10, 10);

        g.paint(out.getContext('2d')!);

        expect(g.water).toBeNull();
        expect(f.made).toHaveLength(1);
    });

    it.each(['color', 'ink'] as const)('paints cobble with its texture in %s', (style) => {
        const set = createMaskSet(W, W, 1);

        for (let i = 0; i < W * W; i++) set.data[0][i * 4] = 255;

        const f = mockFactory();

        const texture = { width: 8, height: 8 } as unknown as CanvasImageSource;

        const textures = new Map([[getMaterial('cobble').look[style].texture, texture]]);

        settlementGround({ ...scene(), style }, set, textures, style, f.createCanvas).paint(f.createCanvas(10, 10).getContext('2d')!);

        expect(f.made.flatMap((rec) => rec.calls).some(({ name, args }) => name === 'createPattern' && args[0] === texture)).toBe(true);
    });

    it('river paint feeds the water mask and is not painted as ground', () => {
        const set = createMaskSet(W, W, 1);

        for (let i = 0; i < W * W; i++) set.data[0][i * 4 + 1] = 255;

        const f = mockFactory();

        const g = settlementGround(scene(), set, new Map(), 'color', f.createCanvas);

        const out = f.createCanvas(10, 10);

        const before = f.made.length;

        g.paint(out.getContext('2d')!);

        expect(g.water?.mask.some((v) => v > 0)).toBe(true);
        expect(f.made.length).toBe(before);
        expect(groundWaterExtra(scene(), set)?.w).toBe(W);
    });

    it('a painted ground channel draws through a mask layer', () => {
        const set = createMaskSet(W, W, 1);

        for (let i = 0; i < W * W; i++) set.data[0][i * 4] = 255;

        const f = mockFactory();

        const g = settlementGround(scene(), set, new Map(), 'ink', f.createCanvas);

        const out = f.createCanvas(10, 10);

        g.paint(out.getContext('2d')!);

        expect(f.made.length).toBeGreaterThan(1);
    });
});
