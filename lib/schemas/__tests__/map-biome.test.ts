import { describe, expect, it } from 'vitest';

import { battleMapObject } from '@/lib/schemas/maps/battle-map-config';
import { EffectSchema } from '@/lib/utils/abilities/schema';

const map = { cols: 10, rows: 10, background: null, opacity: 1 };

describe('map biome', () => {
    it('the map accepts a known biome and none', () => {
        expect(battleMapObject.safeParse({ ...map, biome: 'woodland' }).success).toBe(true);
        expect(battleMapObject.safeParse(map).success).toBe(true);
    });

    it('the map rejects an unknown biome', () => {
        expect(battleMapObject.safeParse({ ...map, biome: 'lava' }).success).toBe(false);
    });

    it('the flag takes an optional terrain', () => {
        const flag = { kind: 'flag', flag: 'ignoreDifficultTerrain' };

        expect(EffectSchema.safeParse(flag).success).toBe(true);
        expect(EffectSchema.safeParse({ ...flag, terrain: 'desert' }).success).toBe(true);
        expect(EffectSchema.safeParse({ ...flag, terrain: 'moon' }).success).toBe(false);
    });
});
