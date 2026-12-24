import { describe, expect, it } from 'vitest';

import { battleMapObject } from '../battle-map-config';
import { lookLightSchema, mapLookSchema } from '../look-parts';

import { MAZE_LIMITS } from '@/lib/constants/battle';
import { DEFAULT_ART } from '@/lib/constants/map-art/materials';

const lamp = {
    x: 1,
    y: 2,
    radius: 3,
    color: '#ffaa00',
    intensity: 0.8,
    flicker: 0.2,
};

const look = { floor: DEFAULT_ART.floor, wall: DEFAULT_ART.wall };

const header = {
    cols: 10,
    rows: 10,
    background: null,
    opacity: 1,
};

describe('look schemas', () => {
    it('accepts a map header with look and lights', () => {
        const parsed = battleMapObject.safeParse({
            ...header,
            look,
            lights: [lamp],
        });

        expect(parsed.success).toBe(true);
    });

    it('rejects more lamps than the limit', () => {
        const lights = Array.from({ length: MAZE_LIMITS.lookLights + 1 }, () => lamp);

        expect(battleMapObject.safeParse({ ...header, lights }).success).toBe(false);
        expect(mapLookSchema.safeParse({ ...look, lights }).success).toBe(false);
    });

    it('rejects an invalid colour', () => {
        expect(lookLightSchema.safeParse({ ...lamp, color: 'red' }).success).toBe(
            false
        );
    });
});
