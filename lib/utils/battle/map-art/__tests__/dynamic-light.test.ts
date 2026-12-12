import { describe, expect, it } from 'vitest';

import {
    ambientLevelOf,
    ART_AMBIENT_THRESHOLDS,
    artLightsToMapLights,
} from '../dynamic-light';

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
        expect(artLightsToMapLights([lamp(9000, 150, 400)])).toEqual([]);
    });

    it('returns an empty list for no lights', () => {
        expect(artLightsToMapLights([])).toEqual([]);
    });
});
