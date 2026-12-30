const MIB = 1024 * 1024;

/** Vercel rejects a larger request before the function runs. */
const PLATFORM_CAP = 4.5 * MIB;

/** JSON request bodies, bytes; a route that needs more than `default` names its own limit. */
export const BODY_LIMITS = {
    default: MIB,
    /** A picked file travels as a data: URL next to the other fields */
    inlineImage: PLATFORM_CAP,
    /** Up to 160k edge keys, or a data: background; an art save is the map and the scene it is built from */
    battleMap: PLATFORM_CAP,
    /** DECK_BYTES_MAX counts characters, and Cyrillic takes two bytes each */
    deck: PLATFORM_CAP,
    /** A world scene: up to 20k stamps and a settlement */
    worldTerrain: PLATFORM_CAP,
    /** A battle scene of 128x128 cells: the masks' rules, walls and stamps, and the map built from them */
    battleTerrain: PLATFORM_CAP,
    /** LOCATION_PAGE_MAX_BYTES counts characters too */
    locationPage: 2 * MIB,
    /** LORE_MAX_BYTES plus the envelope, so the schema answers for a slightly larger lore */
    campaignLore: MIB / 2,
    /** IMPORT_LIMITS.chunkBytes of rows plus the envelope */
    contentImport: 4 * MIB,
    /** 10k diff refs with their hashes */
    sourceSync: 3 * MIB,
} as const;
