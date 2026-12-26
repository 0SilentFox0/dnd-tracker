import { describe, expect, it } from 'vitest';

import { HERO_KINDS } from '@/lib/constants/characters/hero-kinds';
import { heroArchetype } from '@/systems/heroscaling/constants/archetypes';

describe('heroArchetype', () => {
    it('null and an unknown key are the universal 10/1/1/1', () => {
        expect(heroArchetype(null)).toMatchObject({
            key: null,
            hpPerLevel: 10,
            melee: 1,
            ranged: 1,
            magic: 1,
        });
        expect(heroArchetype('x').key).toBeNull();
        expect(heroArchetype('toString').key).toBeNull();
    });

    it('every kind of hero keeps its numbers', () => {
        expect(
            HERO_KINDS.map((kind) => {
                const { key, hpPerLevel, melee, ranged, magic } =
                    heroArchetype(kind);

                return [key, hpPerLevel, melee, ranged, magic];
            })
        ).toEqual([
            ['warrior', 12, 1.2, 0.8, 0.6],
            ['paladin', 13, 1.3, 0.5, 0.7],
            ['ranger', 9, 0.7, 1.3, 0.7],
            ['rogue', 9, 1.4, 1, 0.6],
            ['mage', 8, 0.5, 0.6, 1.2],
        ]);
    });
});
