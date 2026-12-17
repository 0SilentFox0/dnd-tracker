import { BIOMES } from '@/lib/utils/battle/map-art/generate/biomes';
import {
    GEN_DEFAULTS,
    type GenBiome,
    type GenParams,
    type GenSite,
    type GenVariety,
} from '@/lib/utils/battle/map-art/generate/types';
import { mulberry32, type Rng } from '@/lib/utils/common/rng';

export interface BattleParams {
    gen: GenParams;
    /** adds rubble outcrops (difficult ground) on top of the base terrain */
    relief: boolean;
}

const SALT = 0x51ed270b;

const OCTAVES = { min: 2, max: 6 } as const;

const STAMP_FACTOR = { min: 0.4, max: 1.8 } as const;

function sharesFor(biome: GenBiome, rnd: Rng): number[] {
    const raw = BIOMES[biome].ground.map(() => 0.04 + rnd() ** 1.4);

    const sum = raw.reduce((a, b) => a + b, 0);

    return raw.map((v) => v / sum);
}

function varietyOf(biome: GenBiome, rnd: Rng): GenVariety {
    return {
        octaves: OCTAVES.min + Math.floor(rnd() * (OCTAVES.max - OCTAVES.min + 1)),
        shares: sharesFor(biome, rnd),
        stampFactor: STAMP_FACTOR.min + rnd() * (STAMP_FACTOR.max - STAMP_FACTOR.min),
    };
}

/** The variety knobs alone, for previews that keep the user's own water/road/site choices. */
export function varietyFor(seed: number, biome: GenBiome): GenVariety {
    return varietyOf(biome, mulberry32((seed ^ SALT) >>> 0));
}

export function randomBattleParams(seed: number, biome: GenBiome): BattleParams {
    const rnd = mulberry32((seed ^ SALT) >>> 0);

    const variety = varietyOf(biome, rnd);

    const water = rnd() < 0.5;

    const road = rnd() < 0.4;

    const relief = rnd() < 0.5;

    const sites = BIOMES[biome].sites;

    const roll = rnd();

    let site: GenSite = 'none';

    if (road && sites.includes('village') && roll < 0.3) site = 'village';
    else if (sites.includes('camp') && roll > 0.65) site = 'camp';

    return {
        relief,
        gen: { ...GEN_DEFAULTS, biome, seed: seed >>> 0, site, water, road, variety },
    };
}
