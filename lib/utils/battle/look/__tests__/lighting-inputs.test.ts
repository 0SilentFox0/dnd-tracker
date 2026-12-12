import { describe, expect, it } from 'vitest';

import { lightingInputs } from '../lighting-inputs';

import { testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { emptyMaze } from '@/lib/utils/battle/modes/maze/constants';
import { DEFAULT_MAZE_LOOK } from '@/lib/utils/battle/modes/maze/look';
import type { MapLight } from '@/types/battle-grid';

const lamp: MapLight = { x: 2, y: 2, radius: 3, color: '#ffffff', intensity: 1, flicker: 0 };

describe('lightingInputs', () => {
    it('includes closed doors as shadow casters', () => {
        const map = testMap(8, 8, {
            walls: ['1:1:e'],
            doors: { '3:3:e': { open: false }, '4:4:e': { open: true } },
        });

        expect([...lightingInputs(map).walls].sort()).toEqual(['1:1:e', '3:3:e']);
    });

    it('returns map lights for any battle', () => {
        const map = testMap(8, 8, { lights: [lamp] });

        expect(lightingInputs(map).lights).toEqual([lamp]);
    });

    it('legacy maze battle keeps look.lights and maze walls', () => {
        const map = testMap(8, 8, {
            maze: { ...emptyMaze(), walls: ['2:2:s'], look: { ...DEFAULT_MAZE_LOOK, lights: [lamp] } },
        });

        const inputs = lightingInputs(map);

        expect(inputs.lights).toEqual([lamp]);
        expect(inputs.walls).toEqual(['2:2:s']);
    });
});
