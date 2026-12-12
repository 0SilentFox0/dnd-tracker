import { describe, expect, it } from 'vitest';

import { litLightsOf } from '../lit-lights';

import { cellCenter } from '@/lib/utils/battle/grid/layout';
import type { MapLight } from '@/types/battle-grid';

const lamp: MapLight = { x: 2, y: 2, radius: 4, color: '#fff', intensity: 1, flicker: 0 };

describe('litLightsOf', () => {
    it('builds polygons on a hex map with hex wall keys', () => {
        const [lit] = litLightsOf('hex', [lamp], ['2:2:ne', '3:3:n']);

        expect(lit.center).toEqual(cellCenter(lamp, 'hex'));
        expect(lit.polygon.length).toBeGreaterThan(4);
    });

    it('centres a square lamp on its cell', () => {
        const [lit] = litLightsOf('square', [lamp], ['2:2:e']);

        expect(lit.center).toEqual({ x: 250, y: 250 });
    });

    it('rejects a hex wall key on a square map', () => {
        expect(() => litLightsOf('square', [lamp], ['2:2:ne'])).toThrow();
    });
});
