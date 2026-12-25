import type { BattleMapConfig } from '@/types/battle-grid';
import type { ArtMapPatch } from '@/types/battle-map';

const NOTHING = {
    walls: undefined,
    bars: undefined,
    doors: undefined,
    blocked: undefined,
    sightBlocked: undefined,
    background: null,
    backgroundCols: undefined,
    backgroundRows: undefined,
    gridOffset: undefined,
    artBaked: undefined,
    lights: undefined,
    ambientLight: undefined,
} satisfies Record<keyof ArtMapPatch, null | undefined>;

/**
 * The map after an art save. A field with a value none of `known` has (the map as sent, the map as last answered)
 * was edited meanwhile and stays. An answer over the network drops the fields the map no longer has, so an absent
 * one is cleared.
 */
export function withArtPatch(
    map: BattleMapConfig,
    patch: ArtMapPatch,
    known: readonly BattleMapConfig[] = [map]
): BattleMapConfig {
    const kept = (Object.keys(NOTHING) as (keyof ArtMapPatch)[]).filter((field) =>
        known.every((one) => one[field] !== map[field])
    );

    return {
        ...map,
        ...NOTHING,
        ...patch,
        ...Object.fromEntries(kept.map((field) => [field, map[field]])),
    };
}

/** What the server clears from the map when its art is deleted. */
export function withoutArt({ artBaked: _baked, sightBlocked: _sight, ...map }: BattleMapConfig): BattleMapConfig {
    return map;
}
