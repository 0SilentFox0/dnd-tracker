import { describe, expect, it } from 'vitest';

import { getMaterial } from '@/lib/constants/terrain';
import { mockFactory } from '@/lib/utils/canvas/terrain/settlement/__tests__/mock-ctx';
import { createSettlementGround, groundAlpha, groundWaterExtra } from '@/lib/utils/canvas/terrain/settlement/ground-masks';
import { paintDab } from '@/lib/utils/terrain/mask/brush';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { hashSeed, makeNoise, mulberry32 } from '@/lib/utils/terrain/settlement/rng';
import { emptyLocationScene } from '@/lib/utils/terrain/settlement/scene';
import type { TerrainScene, TerrainStyle } from '@/types/maps/terrain';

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

describe('createSettlementGround', () => {
    const scene = (): TerrainScene => ({ ...emptyLocationScene({ w: 1400, h: 1000 }, 3), materials: ['cobble', 'river'] });

    const fill = (set: MaskSet, channel: number) => {
        for (let i = 0; i < W * W; i++) set.data[0][i * 4 + channel] = 255;
    };

    function setup(set: MaskSet, style: TerrainStyle = 'color', textures = new Map<string, CanvasImageSource>()) {
        const f = mockFactory();

        const ground = createSettlementGround(f.createCanvas);

        ground.setSource({ scene: { ...scene(), style }, set, tex: textures, style });

        const out = f.createCanvas(10, 10).getContext('2d')!;

        const calls = () => f.made.flatMap((rec) => rec.calls);

        return { f, ground, out, calls };
    }

    it('without painted masks paints nothing and has no water', () => {
        const { f, ground, out } = setup(createMaskSet(W, W, 1));

        ground.paint(out);
        ground.cut(out);

        expect(ground.water()).toBeNull();
        expect(f.made).toHaveLength(1);
        expect(f.made[0].calls).toHaveLength(0);
    });

    it.each(['color', 'ink'] as const)('paints cobble with its texture in %s, copied to a canvas once', (style) => {
        const set = createMaskSet(W, W, 1);

        fill(set, 0);

        const texture = { width: 8, height: 8 } as unknown as CanvasImageSource;

        const { ground, out, calls } = setup(set, style, new Map([[getMaterial('cobble').look[style].texture, texture]]));

        ground.paint(out);
        ground.paint(out);

        expect(calls().filter(({ name, args }) => name === 'drawImage' && args[0] === texture)).toHaveLength(1);
        expect(calls().filter(({ name }) => name === 'createPattern')).toHaveLength(2);
    });

    it('river paint feeds the water mask and is not painted as ground', () => {
        const set = createMaskSet(W, W, 1);

        fill(set, 1);

        const { f, ground, out } = setup(set);

        ground.paint(out);

        expect(f.made).toHaveLength(1);
        expect(ground.water()?.mask.some((v) => v > 0)).toBe(true);
        expect(groundWaterExtra(scene(), set)?.w).toBe(W);
    });

    it('keeps the water object until the painted water changes', () => {
        const set = createMaskSet(W, W, 1);

        fill(set, 1);

        const { ground } = setup(set);

        const water = ground.water();

        const stroke = (channel: number, mode: 'paint' | 'erase') => ground.touch(paintDab(set, channel, { x: 20, y: 20, radius: 6, softness: 0, strength: 1 }, mode), [0]);

        stroke(1, 'paint');
        expect(ground.water()).toBe(water);
        stroke(1, 'erase');
        expect(ground.water()).not.toBe(water);
        expect(ground.water()?.mask[20 * W + 20]).toBe(0);
    });

    it('a touched rect of the masks is told in units of the settlement, with what the scaling mixes in', () => {
        const { ground } = setup(createMaskSet(W, W, 1));

        const s = scene().settlement!;

        expect(ground.touch({ x0: 10, y0: 20, x1: 14, y1: 30 }, [0])).toEqual([(7 * s.w) / W, (17 * s.h) / W, (17 * s.w) / W, (33 * s.h) / W]);
    });

    describe('another scene over the same masks', () => {
        const STROKE = { x: 30, y: 30, radius: 10, softness: 0, strength: 1 };

        const CORNER = [-3, -3, 67, 67].map((v, i) => (v * (i % 2 ? scene().settlement!.h : scene().settlement!.w)) / 256);

        function painted() {
            const set = createMaskSet(256, 256, 1);

            paintDab(set, 0, STROKE, 'paint');
            paintDab(set, 1, { ...STROKE, x: 200 }, 'paint');

            return { set, ...setup(set) };
        }

        it('has nothing to paint for a material that lies nowhere yet, and keeps the water', () => {
            const { ground } = painted();

            const water = ground.water();

            expect(ground.follow({ ...scene(), materials: [...scene().materials, 'dirt'] }, [])).toEqual([]);
            expect(ground.water()).toBe(water);
        });

        it('a second water beside the first one is water too', () => {
            const { ground, set } = painted();

            const next = { ...scene(), materials: [...scene().materials, 'harbor-water'] };

            expect(ground.water()?.mask[30 * 256 + 218]).toBe(0);
            // in a block that holds the river already, so that both count the same number of blocks
            paintDab(set, 2, { ...STROKE, x: 218, radius: 5 }, 'paint');
            ground.follow(next, []);

            expect(ground.water()?.mask[30 * 256 + 218]).toBe(255);
            expect(ground.water()?.mask).toEqual(groundWaterExtra(next, set)?.mask);
            expect(ground.water()).toBe(ground.water());
        });

        it('paints the part of a material that came or went, or whose picture has arrived', () => {
            const { ground, set } = painted();

            const { materials } = scene();

            const texture = getMaterial('cobble').look.color.texture;

            expect(ground.follow(scene(), ['/elsewhere.webp'])).toEqual([]);
            expect(ground.follow(scene(), [texture])).toEqual([CORNER]);
            expect(ground.follow({ ...scene(), materials: ['dirt', ...materials.slice(1)] }, [])).toEqual([CORNER, CORNER]);
            paintDab(set, 2, STROKE, 'paint');
            expect(ground.follow({ ...scene(), materials: ['dirt', materials[1], 'cobble'] }, [])).toEqual([CORNER]);
        });

        it('is painted whole in another style, seed or size', () => {
            const { ground } = painted();

            const { settlement } = scene();

            expect(ground.follow({ ...scene(), style: 'ink' }, [])).toBeNull();
            expect(ground.follow({ ...scene(), style: 'ink', seed: 99 }, [])).toBeNull();
            expect(ground.follow({ ...scene(), style: 'ink', seed: 99, settlement: { ...settlement!, w: 2 * settlement!.w } }, [])).toBeNull();
        });
    });

    it('a part without the material is not painted', () => {
        const set = createMaskSet(256, 256, 1);

        paintDab(set, 0, { x: 30, y: 30, radius: 10, softness: 0, strength: 1 }, 'paint');

        const { ground, out, calls } = setup(set);

        const s = scene().settlement!;

        ground.paint(out, [s.w / 2, s.h / 2, s.w, s.h]);
        expect(calls()).toHaveLength(0);
        ground.paint(out, [0, 0, s.w / 4, s.h / 4]);
        expect(calls().some(({ name }) => name === 'putImageData')).toBe(true);
    });
});
