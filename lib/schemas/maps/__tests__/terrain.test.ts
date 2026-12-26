import { describe, expect, it } from 'vitest';

import { terrainSceneSchema } from '@/lib/schemas/maps/terrain';
import { emptyScene } from '@/lib/utils/terrain/scene';

const world = () => emptyScene('world', { w: 1024, h: 768 }, 'color', 1, 'grass');

const ok = (v: unknown) => terrainSceneSchema.safeParse(v).success;

describe('terrainSceneSchema', () => {
    it('accepts an empty world scene', () => {
        expect(ok(world())).toBe(true);
    });

    it('rejects 33 materials and accepts 32 in a world scene', () => {
        const mk = (n: number) => Array.from({ length: n }, (_, i) => `m${i}`);

        expect(ok({ ...world(), materials: mk(33) })).toBe(false);
        expect(ok({ ...world(), materials: mk(32) })).toBe(true);
    });

    it('keeps the 16 material / 4 mask limits for location and battle scenes', () => {
        const loc = emptyScene('location', { w: 1024, h: 768 }, 'color', 1, 'grass');

        const mk = (n: number) => Array.from({ length: n }, (_, i) => `m${i}`);

        expect(ok({ ...loc, materials: mk(16) })).toBe(true);
        expect(ok({ ...loc, materials: mk(17) })).toBe(false);
        expect(ok({ ...loc, masks: ['a', 'b', 'c', 'd', 'e'] })).toBe(false);
    });

    it('accepts 8 masks and rejects 9 in a world scene', () => {
        const mk = (n: number) => Array.from({ length: n }, () => 'a');

        expect(ok({ ...world(), masks: mk(8) })).toBe(true);
        expect(ok({ ...world(), masks: mk(9) })).toBe(false);
    });

    it('rejects duplicate materials', () => {
        expect(ok({ ...world(), materials: ['grass', 'grass'] })).toBe(false);
    });

    it('rejects battle data in a world scene', () => {
        const battle = emptyScene('battle', { w: 160, h: 160 }, 'color', 1, 'stone')
            .battle;

        expect(ok({ ...world(), battle })).toBe(false);
    });

    it('rejects a battle scene without battle', () => {
        const scene = emptyScene('battle', { w: 160, h: 160 }, 'color', 1, 'stone');

        expect(ok({ ...scene, battle: undefined })).toBe(false);
    });

    it('rejects size out of bounds', () => {
        expect(ok({ ...world(), size: { w: 0, h: 10 } })).toBe(false);
        expect(ok({ ...world(), size: { w: 4097, h: 10 } })).toBe(false);
        expect(ok({ ...world(), size: { w: 4096, h: 2731 } })).toBe(true);
        expect(ok({ ...emptyScene('battle', { w: 4096, h: 4096 }, 'color', 1, 'grass'), battle: { cols: 256, rows: 256 } })).toBe(false);
    });
});

describe('stampLook', () => {
    it('is optional, accepts painted and schematic in a world or location and rejects other values and modes', () => {
        expect(ok(world())).toBe(true);
        expect(ok({ ...world(), stampLook: 'painted' })).toBe(true);
        expect(ok({ ...world(), stampLook: 'schematic' })).toBe(true);
        expect(ok({ ...world(), stampLook: 'ink' })).toBe(false);
        expect(ok({ ...emptyScene('location', { w: 1024, h: 768 }, 'color', 1, 'grass'), stampLook: 'painted' })).toBe(true);
        expect(ok({ ...emptyScene('battle', { w: 1024, h: 768 }, 'color', 1, 'grass'), stampLook: 'painted' })).toBe(false);
    });
});

describe('atlasTone', () => {
    it('is optional, accepts both tones in a world and rejects other values and modes', () => {
        expect(ok({ ...world(), atlasTone: 'inkarnate' })).toBe(true);
        expect(ok({ ...world(), atlasTone: 'bright' })).toBe(true);
        expect(ok({ ...world(), atlasTone: 'neon' })).toBe(false);
        expect(ok({ ...emptyScene('location', { w: 1024, h: 768 }, 'color', 1, 'grass'), atlasTone: 'bright' })).toBe(false);
        expect(ok({ ...emptyScene('battle', { w: 1024, h: 768 }, 'color', 1, 'grass'), battle: { cols: 8, rows: 8 }, atlasTone: 'bright' })).toBe(false);
    });
});

describe('river widths', () => {
    const withPath = (ws?: number[]) => ({
        ...world(),
        paths: [{ kind: 'river', pts: [[0, 0], [10, 10], [20, 10]], w: 4, ws }],
    });

    it('accepts ws of the same length as pts and rejects a mismatch', () => {
        expect(ok(withPath())).toBe(true);
        expect(ok(withPath([2, 3, 4]))).toBe(true);
        expect(ok(withPath([2, 3]))).toBe(false);
    });
});
