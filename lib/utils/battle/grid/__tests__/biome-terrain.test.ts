import { describe, expect, it } from 'vitest';

import { reachable } from '../path';

import type { MapBiome } from '@/lib/constants/map-biomes';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';

const strider = (terrain?: MapBiome) =>
    placed('f', {
        at: { x: 0, y: 0 },
        abilities: [
            resolved({
                trigger: { event: 'passive' },
                effects: [
                    {
                        kind: 'flag',
                        flag: 'ignoreDifficultTerrain',
                        ...(terrain && { terrain }),
                    },
                ],
            }),
        ],
    });

const mapOf = (biome?: MapBiome) =>
    testMap(6, 1, {
        terrain: { '1:0': { kind: 'difficult' } },
        ...(biome && { biome }),
    });

const cost = (mover: ReturnType<typeof strider>, biome?: MapBiome) =>
    reachable(mapOf(biome), [mover], mover, 5).get('2:0');

describe('ignoreDifficultTerrain bound to a biome', () => {
    it('woodland strider on a woodland map: no penalty', () => {
        expect(cost(strider('woodland'), 'woodland')).toBe(2);
    });

    it('woodland strider on a desert map or a map without biome: penalty', () => {
        expect(cost(strider('woodland'), 'desert')).toBe(3);
        expect(cost(strider('woodland'))).toBe(3);
    });

    it('a flag without terrain works on every map', () => {
        expect(cost(strider())).toBe(2);
        expect(cost(strider(), 'desert')).toBe(2);
    });
});
