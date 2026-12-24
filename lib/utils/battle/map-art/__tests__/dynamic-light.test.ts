import { describe, expect, it } from 'vitest';

import {
    ambientLevelOf,
    ART_AMBIENT_THRESHOLDS,
    artLightsToMapLights,
    darknessOf,
    mapLightsToArtLights,
} from '../dynamic-light';

import { MAP_ART_LIMITS } from '@/lib/constants/map-art/limits';
import { HEX_H } from '@/lib/utils/battle/grid/hex';
import { cellCenter, unitOf } from '@/lib/utils/battle/grid/layout';

describe('ambientLevelOf', () => {
    it.each([
        [0, undefined],
        [0.15, undefined],
        [0.1500001, 'dim'],
        [0.66, 'dim'],
        [0.6600001, 'darkness'],
        [1, 'darkness'],
    ])('darkness %s maps to %s', (darkness, level) => {
        expect(ambientLevelOf(darkness)).toBe(level);
    });

    it('exposes the thresholds', () => {
        expect(ART_AMBIENT_THRESHOLDS).toEqual({ darkness: 0.66, dim: 0.15 });
    });
});

describe('artLightsToMapLights', () => {
    const lamp = (x: number, y: number, radius: number) => ({
        id: 'a',
        x,
        y,
        radius,
        color: '#ffffff',
        intensity: 0.5,
    });

    it('converts scene units to cells, drops the id and adds a zero flicker', () => {
        expect(artLightsToMapLights([lamp(350, 250, 400)])).toEqual([
            { x: 3, y: 2, radius: 4, color: '#ffffff', intensity: 0.5, flicker: 0 },
        ]);
    });

    it('keeps a lamp painted at a cell centre on that cell', () => {
        const at = cellCenter({ x: 7, y: 5 });

        const [light] = artLightsToMapLights([lamp(at.x, at.y, unitOf(4))]);

        expect(light).toMatchObject({ x: 7, y: 5, radius: 4 });
    });

    it('converts hex positions and radius through the hex grid', () => {
        const at = cellCenter({ x: 3, y: 2 }, 'hex');

        const [light] = artLightsToMapLights([lamp(at.x, at.y, HEX_H * 5)], {
            cols: 10,
            rows: 10,
            gridType: 'hex',
        });

        expect(light).toMatchObject({ x: 3, y: 2 });
        expect(light.radius).toBeCloseTo(5);
    });

    it('clamps the radius and drops lamps outside the map or the schema range', () => {
        const map = { cols: 10, rows: 8, gridType: 'square' } as const;

        const out = artLightsToMapLights(
            [
                lamp(150, 150, 10),
                lamp(150, 150, 100000),
                lamp(1500, 150, 400),
                lamp(150, 900, 400),
                lamp(-50, 150, 400),
            ],
            map
        );

        expect(out.map((l) => l.radius)).toEqual([1, 12]);
        expect(artLightsToMapLights([lamp(30_000, 150, 400)])).toEqual([]);
    });

    it('carries every lamp an art scene holds, on any cell of a large map', () => {
        const at = (i: number) => cellCenter({ x: 60 + i, y: 99 });

        const out = artLightsToMapLights(
            Array.from({ length: MAP_ART_LIMITS.lights }, (_, i) => lamp(at(i).x, at(i).y, 400)),
            { cols: 128, rows: 100, gridType: 'square' }
        );

        expect(out).toHaveLength(MAP_ART_LIMITS.lights);
        expect(out.at(-1)).toMatchObject({ x: 123, y: 99 });
    });

    it('returns an empty list for no lights', () => {
        expect(artLightsToMapLights([])).toEqual([]);
    });
});

describe('lights of a map as art', () => {
    const torch = { x: 3, y: 2, radius: 5, color: '#ffb347', intensity: 0.9, flicker: 0.7 };

    it.each(['square', 'hex'] as const)('come back unchanged on a %s grid, the flicker included', (gridType) => {
        const map = { cols: 10, rows: 10, gridType, lights: [torch, { ...torch, x: 9, y: 9, flicker: 0 }] };

        const art = mapLightsToArtLights(map);

        expect(new Set(art.map((l) => l.id)).size).toBe(2);
        expect(artLightsToMapLights(art, map).map((l) => ({ ...l, radius: Math.round(l.radius * 1000) / 1000 }))).toEqual(map.lights);
    });

    it('a moved lamp starts without flicker', () => {
        const map = { cols: 10, rows: 10, lights: [torch] };

        const [lamp] = mapLightsToArtLights(map);

        expect(artLightsToMapLights([{ ...lamp, x: lamp.x + 100 }], map)).toEqual([{ ...torch, x: 4, flicker: 0 }]);
    });

    it.each(['dim', 'darkness'] as const)('%s keeps its level', (level) => {
        expect(ambientLevelOf(darknessOf(level))).toBe(level);
    });

    it('bright and unset are no darkness', () => {
        expect([darknessOf('bright'), darknessOf(undefined)]).toEqual([0, 0]);
    });
});
