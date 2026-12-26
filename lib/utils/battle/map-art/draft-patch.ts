import type { BattleMapConfig } from '@/types/battle/grid';
import type { ArtMapPatch } from '@/types/maps/battle-map';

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

const PLACED: ReadonlySet<string> = new Set(['backgroundCols', 'backgroundRows', 'gridOffset']);

/**
 * The map after an art save. A field with a value none of `known` has (the map as sent, the map as last answered)
 * was edited meanwhile and stays. An answer over the network drops the fields the map no longer has, so an absent
 * one is cleared. A picture the save put on the map comes with its own scale.
 */
export function withArtPatch(
    map: BattleMapConfig,
    patch: ArtMapPatch,
    known: readonly BattleMapConfig[] = [map]
): BattleMapConfig {
    const edited = (field: keyof ArtMapPatch) => known.every((one) => one[field] !== map[field]);

    const replaced =
        !edited('background') && known.every((one) => one.background !== (patch.background ?? null));

    const kept = (Object.keys(NOTHING) as (keyof ArtMapPatch)[]).filter(
        (field) => edited(field) && !(replaced && PLACED.has(field))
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
