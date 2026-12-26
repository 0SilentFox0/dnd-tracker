import type { Race } from '@/types/content/races';

export interface RaceCatalogStats {
    races: number;
    traits: number;
    types: number;
}

export function raceCreatureType(race: Pick<Race, 'passiveAbility'>) {
    const passive = race.passiveAbility;

    if (!passive || typeof passive !== 'object') return null;

    return passive.creatureType?.trim() || null;
}

export function raceCatalogStats(races: Race[]): RaceCatalogStats {
    const types = new Set<string>();

    let traits = 0;

    for (const race of races) {
        const type = raceCreatureType(race);

        if (type) types.add(type);

        traits += race.abilityCount ?? race.abilities?.length ?? 0;
    }

    return { races: races.length, traits, types: types.size };
}
