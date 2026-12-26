import { describe, expect, it } from 'vitest';

import { terrainSceneSchema } from '@/lib/schemas/maps/terrain';
import {
    emptyScene,
    materialSlot,
    migrateTerrainScene,
} from '@/lib/utils/terrain/scene';

describe('emptyScene', () => {
    it('passes the schema for every mode', () => {
        expect(
            terrainSceneSchema.safeParse(
                emptyScene('world', { w: 1024, h: 768 }, 'color', 1, 'grass')
            ).success
        ).toBe(true);
        expect(
            terrainSceneSchema.safeParse(
                emptyScene('battle', { w: 320, h: 240 }, 'ink', 1, 'stone')
            ).success
        ).toBe(true);
    });
});

describe('materialSlot', () => {
    it('maps index to mask and channel', () => {
        expect(materialSlot(0)).toEqual({ mask: 0, channel: 0 });
        expect(materialSlot(5)).toEqual({ mask: 1, channel: 1 });
        expect(materialSlot(15)).toEqual({ mask: 3, channel: 3 });
    });

    it('throws out of range', () => {
        expect(() => materialSlot(16)).toThrow();
        expect(() => materialSlot(-1)).toThrow();
    });
});

describe('migrateTerrainScene', () => {
    it('returns v1 unchanged', () => {
        const scene = emptyScene('world', { w: 64, h: 64 }, 'color', 3, 'grass');

        expect(migrateTerrainScene(scene)).toEqual(scene);
    });

    it('rejects v2', () => {
        const scene = { ...emptyScene('world', { w: 64, h: 64 }, 'color', 3, 'g'), v: 2 };

        expect(() => migrateTerrainScene(scene)).toThrow();
    });
});
