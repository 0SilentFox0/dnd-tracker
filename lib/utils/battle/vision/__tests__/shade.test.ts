import { describe, expect, it } from 'vitest';

import { lightShade } from '../shade';

import { testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';

describe('lightShade', () => {
    it('is empty for a bright map without dark zones', () => {
        expect(lightShade(testMap(6, 6), [], null, 5)).toEqual({
            dark: [],
            dim: [],
        });
    });

    it('lists zone darkness cells on a bright map', () => {
        const map = testMap(6, 6, {
            terrain: { '1:1': { kind: 'hazard', light: 'darkness' } },
        });

        expect(lightShade(map, [], null, 5).dark).toEqual(['1:1']);
    });

    it('shades every cell in ambient darkness and respects the window', () => {
        const map = testMap(6, 6, { ambientLight: 'darkness' });

        expect(lightShade(map, [], null, 5).dark).toHaveLength(36);
        expect(
            lightShade(map, [], { x: 0, y: 0, cols: 2, rows: 3 }, 5).dark
        ).toHaveLength(6);
    });

    it('an emitter carves bright and dim cells out of the darkness', () => {
        const map = testMap(10, 10, { ambientLight: 'darkness' });

        const shade = lightShade(
            map,
            [{ cells: [{ x: 5, y: 5 }], bright: 5, dim: 5 }],
            null,
            5
        );

        expect(shade.dark).not.toContain('5:5');
        expect(shade.dark).not.toContain('6:5');
        expect(shade.dim).toContain('7:5');
        expect(shade.dim).not.toContain('5:5');
    });

    it('dim ambient light shades everything as dim', () => {
        const map = testMap(4, 4, { ambientLight: 'dim' });

        expect(lightShade(map, [], null, 5)).toMatchObject({
            dark: [],
            dim: expect.any(Array),
        });
        expect(lightShade(map, [], null, 5).dim).toHaveLength(16);
    });
});
