import {
    baseDoorsOf,
    composeEffectiveMap,
} from '@/lib/utils/battle/map-storage/effective-map';
import type { ScenePatch } from '@/lib/utils/battle/store/types';
import type { BattleMapConfig, BattleMapState } from '@/types/battle/grid';

/** The map as a result leaves it: an absent `map` in the patch is "unchanged", `null` is "removed". */
export const currentMapOf = (
    patch: ScenePatch | undefined,
    before: BattleMapConfig | null
): BattleMapConfig | null => (patch?.map !== undefined ? patch.map : before);

/** The map creatures stand on after a result: its doors and removed edges come from the state the same result leaves. */
export function playMapOf(
    patch: ScenePatch | undefined,
    before: BattleMapConfig | null,
    stateBefore: BattleMapState | null | undefined
): BattleMapConfig | null {
    const map = currentMapOf(patch, before);

    if (!map || (patch?.map === undefined && patch?.mapState === undefined))
        return map;

    const state = patch.mapState === undefined ? stateBefore : patch.mapState;

    const doors = baseDoorsOf(map.doors);

    return composeEffectiveMap(
        doors === map.doors ? map : { ...map, doors },
        state
    );
}
