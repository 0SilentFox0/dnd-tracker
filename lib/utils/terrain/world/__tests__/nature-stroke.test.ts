import { describe, expect, it } from 'vitest';

import { smallNatureStroke } from '../nature-stroke';
import { emptyWorldScene } from '../scene';

import type { TerrainScene } from '@/types/maps/terrain';

const LONG = 2000;

const scene = (over: Partial<TerrainScene> = {}): TerrainScene => ({
    ...emptyWorldScene({ w: LONG, h: 1500 }, 'color', 1),
    ...over,
});

describe('smallNatureStroke', () => {
    it('leaves a big brush to the mask and a small one to single objects', () => {
        for (const brush of ['forest', 'mount', 'hills'] as const) {
            expect(smallNatureStroke(scene(), brush, LONG / 10)).toBeNull();
            expect(smallNatureStroke(scene(), brush, LONG / 200)?.width).toBeGreaterThan(0);
        }
    });

    it('always places hills where the look has no hills carpet', () => {
        for (const look of [{ atlasTone: 'bright' }, { stampLook: 'schematic' }] as const) {
            expect(smallNatureStroke(scene(look), 'hills', LONG / 10)).not.toBeNull();
            expect(smallNatureStroke(scene(look), 'mount', LONG / 10)).toBeNull();
        }
    });
});
