import { describe, expect, it } from 'vitest';

import { lightsOf } from '../lights';

import { MAZE_LIMITS } from '@/lib/constants/battle';
import { EMISSIVE_FLOOR_CODES } from '@/lib/constants/map-art/emissive-floors';
import { DEFAULT_ART } from '@/lib/constants/map-art/materials';
import type { MapLight, MapLook } from '@/types/battle-grid';

const lamp = (x: number, y: number): MapLight => ({
    x,
    y,
    radius: 3,
    color: '#ffffff',
    intensity: 1,
    flicker: 0,
});

const plain = (lights?: MapLight[]): MapLook => ({
    floor: DEFAULT_ART.floor,
    wall: DEFAULT_ART.wall,
    lights,
});

const [lava] = [...EMISSIVE_FLOOR_CODES];

const lavaLook: MapLook = { floor: lava, wall: DEFAULT_ART.wall };

const dims = { cols: 12, rows: 12 };

describe('lightsOf', () => {
    it('is empty without look or lights', () => {
        expect(lightsOf({ ...dims })).toEqual([]);
    });

    it('returns manual map lights', () => {
        expect(lightsOf({ ...dims, lights: [lamp(1, 1)] })).toEqual([lamp(1, 1)]);
    });

    it('reads legacy look.lights', () => {
        expect(lightsOf({ ...dims, look: plain([lamp(2, 2)]) })).toEqual([
            lamp(2, 2),
        ]);
    });

    it('map.lights wins over look.lights', () => {
        const lights = lightsOf({
            ...dims,
            look: plain([lamp(2, 2)]),
            lights: [lamp(5, 5)],
        });

        expect(lights).toEqual([lamp(5, 5)]);
    });

    it('lava floor yields capped auto lights', () => {
        const lights = lightsOf({ ...dims, look: lavaLook });

        expect(lights.length).toBeGreaterThan(0);
        expect(lights.length).toBeLessThanOrEqual(MAZE_LIMITS.emissiveLights);
    });

    it('auto lights skip blocked cells', () => {
        const blocked = Array.from({ length: 12 }, (_, y) =>
            Array.from({ length: 12 }, (_, x) => `${x}:${y}`)
        ).flat();

        expect(lightsOf({ ...dims, look: lavaLook, blocked })).toEqual([]);
    });

    it('auto lights add to manual ones', () => {
        const lights = lightsOf({
            ...dims,
            look: lavaLook,
            lights: [lamp(0, 0)],
        });

        expect(lights[0]).toEqual(lamp(0, 0));
        expect(lights.length).toBeGreaterThan(1);
    });

    it('caches per look object', () => {
        const map = { ...dims, look: lavaLook };

        expect(lightsOf(map)).toBe(lightsOf({ ...map }));
    });

    it('recomputes when the map size changes', () => {
        const small = lightsOf({ cols: 4, rows: 4, look: lavaLook });

        expect(lightsOf({ ...dims, look: lavaLook })).not.toBe(small);
    });
});
