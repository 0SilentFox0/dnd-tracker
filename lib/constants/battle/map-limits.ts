import { BATTLE_TERRAIN_MAX_SIDE } from '@/lib/constants/terrain/battle-size';

export const BATTLE_MAP_BACKGROUND_FORMATS = {
    'image/png': 'png',
    'image/webp': 'webp',
    'image/jpeg': 'jpg',
} as const;

export const BATTLE_MAP_BACKGROUND_TYPES = Object.keys(
    BATTLE_MAP_BACKGROUND_FORMATS
) as (keyof typeof BATTLE_MAP_BACKGROUND_FORMATS)[];

export const MAP_LIMITS = {
    backgroundUploadBytes: 8 * 1024 * 1024,
    minSide: 4,
    photoMaxSide: 60,
    tileMaxSide: 200,
    inlineMaxEdges: 7200,
    libraryMaxEdges: 80000,
    chunk: 16,
    maxPerCampaign: 100,
    createRate: { limit: 20, windowSeconds: 60 },
    maxTerrainCells: 3600,
    // a map that opens in the terrain painter must be savable with a rule in every cell
    libraryMaxTerrainCells: BATTLE_TERRAIN_MAX_SIDE ** 2,
    doorsMax: 500,
    // for a campaign without the map library
    battleMaxSide: 60,
} as const;

export const START_ZONES_MAX = 8;
