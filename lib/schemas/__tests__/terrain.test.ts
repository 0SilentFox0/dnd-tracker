import { describe, expect, it } from 'vitest';

import { terrainSceneSchema } from '@/lib/schemas/terrain';
import { emptyScene } from '@/lib/utils/terrain/scene';

const world = () => emptyScene('world', { w: 1024, h: 768 }, 'color', 1, 'grass');

const ok = (v: unknown) => terrainSceneSchema.safeParse(v).success;

describe('terrainSceneSchema', () => {
    it('accepts an empty world scene', () => {
        expect(ok(world())).toBe(true);
    });

    it('rejects 17 materials', () => {
        const materials = Array.from({ length: 17 }, (_, i) => `m${i}`);

        expect(ok({ ...world(), materials })).toBe(false);
    });

    it('accepts 16 materials', () => {
        const materials = Array.from({ length: 16 }, (_, i) => `m${i}`);

        expect(ok({ ...world(), materials })).toBe(true);
    });

    it('rejects 5 masks', () => {
        expect(ok({ ...world(), masks: ['a', 'b', 'c', 'd', 'e'] })).toBe(false);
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
