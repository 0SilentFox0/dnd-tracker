import { type DeltaFog, fogContextOf } from './fog-filter';

import { composeEffectiveMap } from '@/lib/utils/battle/map-storage/effective-map';
import { persistedMap } from '@/lib/utils/battle/map-storage/persisted-map';
import type { BattleMeta, LoadedBattle } from '@/lib/utils/battle/store';
import { currentMapOf } from '@/lib/utils/battle/store/current-map';
import type { ScenePatch } from '@/lib/utils/battle/store/types';
import type { BattleMapConfig, BattleMapState } from '@/types/battle-grid';

const COMPOSED_KEYS = ['walls', 'bars', 'doors'] as const;

/** The map as the next load composes it: a result may carry the doors of the base, or those from before a change of the state */
function mapAfter(
    meta: BattleMeta,
    scene: ScenePatch | undefined,
    mapState: BattleMapState | null | undefined
): BattleMapConfig | null {
    const map = currentMapOf(scene, meta.map);

    // map-update composes its own map from the new library version
    if (!map || scene?.mapRef) return map;

    // the same object keeps the sight counted for it
    if (
        mapState === meta.mapState &&
        COMPOSED_KEYS.every((key) => map[key] === meta.map?.[key])
    )
        return map;

    const { walls = [], bars = [] } = meta.mapBase ?? map;

    return composeEffectiveMap(
        persistedMap(meta, map, mapState),
        mapState,
        meta.mapRef && { walls, bars }
    );
}

/** What the players' part of a change is counted from: the battle before it and after it, both with the map composed */
export function deltaFogOf(
    { meta, participants }: Pick<LoadedBattle, 'meta' | 'participants'>,
    scene: ScenePatch | undefined
): DeltaFog {
    const mapState =
        scene?.mapState === undefined ? meta.mapState : scene.mapState;

    return {
        before: fogContextOf(meta),
        after: fogContextOf({
            dmUserIds: meta.dmUserIds,
            map: mapAfter(meta, scene, mapState),
            mapState,
            rules: meta.rules,
        }),
        beforeParticipants: participants,
    };
}
