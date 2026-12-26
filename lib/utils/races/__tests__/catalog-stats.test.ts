import { describe, expect, it } from 'vitest';

import {
    raceCatalogStats,
    raceCreatureType,
} from '@/lib/utils/races/catalog-stats';
import type { Race } from '@/types/content/races';

const race = (over: Partial<Race>) => ({ id: 'r', name: 'n', ...over }) as Race;

describe('raceCreatureType', () => {
    it('reads a trimmed type and ignores legacy string passives', () => {
        expect(
            raceCreatureType(
                race({
                    passiveAbility: {
                        creatureType: ' Humanoid ',
                        description: '',
                    },
                })
            )
        ).toBe('Humanoid');
        expect(
            raceCreatureType(race({ passiveAbility: 'text' as never }))
        ).toBeNull();
        expect(raceCreatureType(race({}))).toBeNull();
    });
});

describe('raceCatalogStats', () => {
    it('is all zeros for an empty list', () => {
        expect(raceCatalogStats([])).toEqual({ races: 0, traits: 0, types: 0 });
    });

    it('counts distinct types and sums abilities', () => {
        const typed = (creatureType: string) => ({
            creatureType,
            description: '',
        });

        const ability = {} as never;

        const stats = raceCatalogStats([
            race({
                passiveAbility: typed('Fey'),
                abilities: [ability, ability],
            }),
            race({ passiveAbility: typed('Fey'), abilities: [ability] }),
            race({ passiveAbility: typed('Beast') }),
            race({}),
        ]);

        expect(stats).toEqual({ races: 4, traits: 3, types: 2 });
    });
});

describe('raceCatalogStats of list rows', () => {
    it('takes the count the list sends over the abilities it may lack', () => {
        const rows = [{ abilityCount: 3 }, { abilityCount: 1, abilities: [{}] }] as never;

        expect(raceCatalogStats(rows).traits).toBe(4);
    });
});
