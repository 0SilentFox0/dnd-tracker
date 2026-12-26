import { describe, expect, it } from 'vitest';

import { mazeLightSources, mazeLitCells } from '../light';

import { MAZE_LIMITS } from '@/lib/constants/battle';
import { EMISSIVE_FLOOR_CODES } from '@/lib/constants/map-art/emissive-floors';
import { DEFAULT_ART } from '@/lib/constants/map-art/materials';
import { mazeGrid } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';
import type { MapLight } from '@/types/battle/grid';

const lamp = (x: number, y: number, radius = 3): MapLight => ({
    x,
    y,
    radius,
    color: '#ffffff',
    intensity: 1,
    flicker: 0,
});

const withLights = (lights: MapLight[], walls: string[] = []) =>
    mazeGrid({ walls, look: { floor: DEFAULT_ART.floor, wall: DEFAULT_ART.wall, lights } }, 12);

describe('mazeLightSources', () => {
    it('returns the look lights', () => {
        expect(mazeLightSources(withLights([lamp(2, 2)]))).toHaveLength(1);
    });

    it('no look and no emissive floor means no sources', () => {
        expect(mazeLightSources(mazeGrid({}, 6))).toEqual([]);
    });

    it('lava floor becomes capped auto lights', () => {
        const [first] = [...EMISSIVE_FLOOR_CODES];

        const sources = mazeLightSources(
            mazeGrid({ look: { floor: first, wall: DEFAULT_ART.wall } }, 12)
        );

        expect(sources.length).toBeGreaterThan(0);
        expect(sources.length).toBeLessThanOrEqual(MAZE_LIMITS.emissiveLights);
    });
});

describe('mazeLitCells', () => {
    it('lights cells within the radius', () => {
        const lit = mazeLitCells(withLights([lamp(5, 5, 2)]));

        expect(lit.has('5:5')).toBe(true);
        expect(lit.has('7:5')).toBe(true);
        expect(lit.has('8:5')).toBe(false);
    });

    it('a wall stops the light', () => {
        const lit = mazeLitCells(withLights([lamp(5, 5, 4)], ['6:5:e']));

        expect(lit.has('6:5')).toBe(true);
        expect(lit.has('7:5')).toBe(false);
    });
});
