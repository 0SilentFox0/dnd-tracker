import { describe, expect, it } from 'vitest';

import { newLight, toggleBlocked, unblock } from '../cell-strokes';

import { MAP_LIMITS } from '@/lib/constants/map-limits';
import { emptyScene } from '@/lib/utils/battle/map-art';
import type { MapArtScene } from '@/types/battle-map';

const sceneWith = (over: Partial<MapArtScene>): MapArtScene => ({ ...emptyScene(), ...over });

const fullBlocked = Object.fromEntries(
    Array.from({ length: MAP_LIMITS.maxTerrainCells }, (_, i) => [`${i}:0`, null])
);

describe('toggleBlocked', () => {
    it('blocks a cell with the material, a second stroke frees it', () => {
        const blocked = toggleBlocked(emptyScene(), { x: 2, y: 3 }, 'rock');

        expect(blocked?.blocked).toEqual({ '2:3': 'rock' });
        expect(blocked && toggleBlocked(blocked, { x: 2, y: 3 }, null)?.blocked).toEqual({});
    });

    it('a full scene refuses a new cell but still frees an old one', () => {
        const full = sceneWith({ blocked: fullBlocked });

        expect(toggleBlocked(full, { x: 0, y: 5 }, null)).toBeNull();
        expect(toggleBlocked(full, { x: 0, y: 0 }, null)?.blocked).not.toHaveProperty('0:0');
    });
});

describe('unblock', () => {
    it('keeps the scene itself when no cell was blocked', () => {
        const scene = sceneWith({ blocked: { '1:1': null } });

        expect(unblock(scene, ['2:2'])).toBe(scene);
        expect(unblock(scene, ['1:1', '2:2']).blocked).toEqual({});
    });
});

describe('newLight', () => {
    it('stands where it is put, up to 64 of them', () => {
        const light = newLight(emptyScene(), { x: 5, y: 7 });

        if (!light) throw new Error('no light');

        expect(light).toMatchObject({ x: 5, y: 7 });
        expect(newLight(sceneWith({ lights: Array(63).fill(light) }), { x: 0, y: 0 })).not.toBeNull();
        expect(newLight(sceneWith({ lights: Array(64).fill(light) }), { x: 0, y: 0 })).toBeNull();
    });
});
