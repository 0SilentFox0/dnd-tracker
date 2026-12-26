import { describe, expect, it } from 'vitest';

import { newLight, toggleBlocked, unblock } from '../cell-strokes';

import { MAP_LIMITS } from '@/lib/constants/battle/map-limits';
import { emptyScene } from '@/lib/utils/battle/map-art';
import type { MapArtScene } from '@/types/maps/battle-map';

const sceneWith = (over: Partial<MapArtScene>): MapArtScene => ({ ...emptyScene(), ...over });

const fullBlocked = Object.fromEntries(
    Array.from({ length: MAP_LIMITS.libraryMaxTerrainCells }, (_, i) => [`${i}:0`, null])
);

describe('toggleBlocked', () => {
    it('blocks a cell with the material, a second stroke frees it', () => {
        const blocked = toggleBlocked(emptyScene(), [{ x: 2, y: 3 }], 'rock');

        expect(blocked?.blocked).toEqual({ '2:3': 'rock' });
        expect(blocked && toggleBlocked(blocked, [{ x: 2, y: 3 }], null)?.blocked).toEqual({});
    });

    it('a full scene refuses a new cell but still frees an old one', () => {
        const full = sceneWith({ blocked: fullBlocked });

        expect(toggleBlocked(full, [{ x: 0, y: 5 }], null)).toBeNull();
        expect(toggleBlocked(full, [{ x: 0, y: 0 }], null)?.blocked).not.toHaveProperty('0:0');
    });
});

describe('toggleBlocked along a drag', () => {
    const drag = [1, 2, 3, 3].map((x) => ({ x, y: 0 }));

    const scene = sceneWith({ blocked: { '2:0': 'old' } });

    it('from a free cell blocks every cell of it and leaves a blocked one as it is', () => {
        expect(toggleBlocked(scene, drag, 'rock')?.blocked).toEqual({ '1:0': 'rock', '2:0': 'old', '3:0': 'rock' });
    });

    it('from a blocked cell frees every cell of it', () => {
        const all = toggleBlocked(scene, drag, 'rock') ?? scene;

        expect(toggleBlocked(all, drag.slice(1), 'rock')?.blocked).toEqual({ '1:0': 'rock' });
    });

    it('is refused whole when it does not fit in', () => {
        const last = sceneWith({ blocked: Object.fromEntries(Object.entries(fullBlocked).slice(1)) });

        expect(toggleBlocked(last, [{ x: 0, y: 5 }], null)).not.toBeNull();
        expect(toggleBlocked(last, [{ x: 0, y: 5 }, { x: 1, y: 5 }], null)).toBeNull();
        expect(toggleBlocked(last, [{ x: 0, y: 5 }, { x: 0, y: 5 }, { x: 1, y: 0 }], null)).not.toBeNull();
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
