import {
    type FogContext,
    type FogSight,
    fogSightOfPlayers,
    withoutPosition,
} from '@/lib/utils/battle/fog/participant-visibility';
import { hazardsForPlayers } from '@/lib/utils/battle/fog/unseen-hazards';
import { diffRecord } from '@/lib/utils/battle/grid/record-diff';
import { diffTerrain } from '@/lib/utils/battle/grid/terrain';
import type { LoadedBattle } from '@/lib/utils/battle/store';
import type { ClientBattleDelta } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

export interface DeltaFog {
    before: FogContext;
    after: FogContext;
    beforeParticipants: BattleParticipant[];
}

export const fogContextOf = (
    meta: Pick<LoadedBattle['meta'], 'map' | 'mapState'>
): FogContext => ({ map: meta.map, fog: meta.mapState?.fog });

/** Sight moves without the map, so the hazards are compared as the players had them and as they have them now. */
function fogFilterScene(
    scene: ClientBattleDelta['scene'],
    fog: DeltaFog,
    sight: { was: FogSight; now: FogSight },
    participants: BattleParticipant[]
): ClientBattleDelta['scene'] {
    const { was, now } = sight;

    const shown = (map: BattleMapConfig) =>
        hazardsForPlayers(map, now.visible, participants);

    if (scene.map !== undefined)
        return { ...scene, map: scene.map && shown(scene.map) };

    const { map: mapBefore } = fog.before;

    const { map: mapAfter } = fog.after;

    if (!mapBefore || !mapAfter) return scene;

    const before = hazardsForPlayers(
        mapBefore,
        was.visible,
        fog.beforeParticipants
    );

    const after = shown(mapAfter);

    if (before === mapBefore && after === mapAfter) return scene;

    return {
        ...scene,
        terrain: diffTerrain(before.terrain, after.terrain) ?? undefined,
        spellZones: diffRecord(before.spellZones, after.spellZones) ?? undefined,
        wallSegments:
            diffRecord(before.wallSegments, after.wallSegments) ?? undefined,
    };
}

export function fogFilterDelta(
    full: ClientBattleDelta,
    fog: DeltaFog,
    participants: BattleParticipant[]
): ClientBattleDelta {
    const now = fogSightOfPlayers(fog.after, participants);

    const was = fogSightOfPlayers(fog.before, fog.beforeParticipants);

    const delta = {
        ...full,
        scene:
            full.scene &&
            fogFilterScene(full.scene, fog, { was, now }, participants),
    };

    const hidden = now.hiddenIds;

    const hiddenBefore = was.hiddenIds;

    if (!hidden.size && !hiddenBefore.size) return delta;

    const upsertedIds = new Set(delta.upserted.map((p) => p.basicInfo.id));

    const flipped = participants.filter(
        (p) =>
            hidden.has(p.basicInfo.id) !== hiddenBefore.has(p.basicInfo.id) &&
            !upsertedIds.has(p.basicInfo.id)
    );

    const upserted = [...delta.upserted, ...flipped].map((p) =>
        hidden.has(p.basicInfo.id) ? withoutPosition(p) : p
    );

    const patched = delta.patched?.map((patch) =>
        hidden.has(patch.id) ? withoutPosition(patch) : patch
    );

    const same =
        !flipped.length &&
        upserted.every((p, i) => p === delta.upserted[i]) &&
        (!patched || patched.every((p, i) => p === delta.patched?.[i]));

    return same ? delta : { ...delta, upserted, ...(patched && { patched }) };
}

export function fogRedacted(
    participants: BattleParticipant[],
    { hiddenIds: hidden }: FogSight
): BattleParticipant[] {
    if (!hidden.size) return participants;

    return participants.map((p) =>
        hidden.has(p.basicInfo.id) ? withoutPosition(p) : p
    );
}
