import type {
    FogContext,
    FogSight,
} from '@/lib/utils/battle/fog/participant-visibility';
import {
    type PartySight,
    partySightOf,
} from '@/lib/utils/battle/fog/party-sight';
import { placeOf, withoutPosition } from '@/lib/utils/battle/fog/place';
import { cellKey, gridOf } from '@/lib/utils/battle/grid/geometry';
import { cellsOf } from '@/lib/utils/battle/grid/occupancy';
import { diffRecord } from '@/lib/utils/battle/grid/record-diff';
import { diffTerrain } from '@/lib/utils/battle/grid/terrain';
import {
    MODE_MAP_KEYS,
    type ModeDeltas,
    modeDeltas,
} from '@/lib/utils/battle/modes/client';
import type { LoadedBattle } from '@/lib/utils/battle/store';
import {
    mapForPlayer,
    playerDoorDelta,
    playerDoorState,
    playerMap,
} from '@/lib/utils/battle/view/player-map';
import type { BattleParticipantPatch, ClientBattleDelta } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';
import type { MapStateDelta } from '@/types/battle-grid';

export interface DeltaFog {
    before: FogContext;
    after: FogContext;
    beforeParticipants: BattleParticipant[];
}

export const fogContextOf = (
    meta: Pick<LoadedBattle['meta'], 'map' | 'mapState' | 'dmUserIds'>
): FogContext => ({
    map: meta.map,
    fog: meta.mapState?.fog,
    doors: meta.mapState?.doors,
    dmUserIds: meta.dmUserIds ?? null,
});

const NO_MAP_RECORDS = {
    terrain: undefined,
    spellZones: undefined,
    sensors: undefined,
    wallSegments: undefined,
};

const NO_MODES = Object.fromEntries(
    MODE_MAP_KEYS.map((key) => [key, undefined])
) as ModeDeltas;

/** Sight and owners move without the map, so it is compared as the viewer had it and as the viewer has it now. */
function fogFilterScene(
    scene: ClientBattleDelta['scene'],
    fog: DeltaFog,
    sight: { was: FogSight; now: FogSight },
    participants: BattleParticipant[],
    userId: string | null
): ClientBattleDelta['scene'] {
    const { was, now } = sight;

    const { dmUserIds } = fog.after;

    const viewer = { visible: now.visible, participants, dmUserIds, userId };

    if (scene.map !== undefined)
        return {
            ...scene,
            ...NO_MAP_RECORDS,
            ...NO_MODES,
            map: scene.map && playerMap(scene.map, viewer),
        };

    const { map: mapBefore } = fog.before;

    const { map: mapAfter } = fog.after;

    if (!mapBefore || !mapAfter) return scene;

    const before = mapForPlayer(mapBefore, {
        visible: was.visible,
        participants: fog.beforeParticipants,
        dmUserIds: fog.before.dmUserIds,
        userId,
    });

    const after = mapForPlayer(mapAfter, viewer);

    if (before === mapBefore && after === mapAfter) return scene;

    return {
        ...scene,
        terrain: diffTerrain(before.terrain, after.terrain) ?? undefined,
        spellZones:
            diffRecord(before.spellZones, after.spellZones) ?? undefined,
        sensors: diffRecord(before.sensors, after.sensors) ?? undefined,
        wallSegments:
            diffRecord(before.wallSegments, after.wallSegments) ?? undefined,
        ...NO_MODES,
        ...modeDeltas(before, after),
    };
}

function playerMapState(
    delta: MapStateDelta | undefined,
    { before, after }: DeltaFog
): MapStateDelta | undefined {
    const doors = playerDoorDelta(
        playerDoorState(before.map, before.doors),
        playerDoorState(after.map, after.doors)
    );

    const { doors: _raw, ...rest } = delta ?? {};

    const state = { ...rest, ...(doors && { doors }) };

    return Object.keys(state).length ? state : undefined;
}

const sights = new WeakMap<DeltaFog, { was: PartySight; now: PartySight }>();

/** Once per change: the channel and the answer of the same request ask for it */
export function sightsOf(fog: DeltaFog, participants: BattleParticipant[]) {
    const known = sights.get(fog);

    if (known) return known;

    const sight = {
        was: partySightOf(fog.before, fog.beforeParticipants),
        now: partySightOf(fog.after, participants),
    };

    sights.set(fog, sight);

    return sight;
}

/** The cells the players do not see somebody in, before or after the change */
export function unseenCellsOf(
    fog: DeltaFog,
    participants: BattleParticipant[]
): ReadonlySet<string> {
    const { was, now } = sightsOf(fog, participants);

    const cells = (
        { map }: FogContext,
        list: BattleParticipant[],
        { hiddenIds }: PartySight
    ) =>
        list
            .filter((p) => hiddenIds.has(p.basicInfo.id))
            .flatMap((p) => cellsOf(p, gridOf(map)).map(cellKey));

    return new Set([
        ...cells(fog.before, fog.beforeParticipants, was),
        ...cells(fog.after, participants, now),
    ]);
}

const seenAs = (p: BattleParticipant, sight: PartySight): BattleParticipant => {
    const { id } = p.basicInfo;

    if (sight.hiddenIds.has(id)) return withoutPosition(p);

    return sight.litUnseenIds.has(id)
        ? { ...p, battleData: { ...p.battleData, litUnseen: true } }
        : p;
};

/** What a patch has to say when the party's sight of `p` changes, though `p` itself may not have */
function sightPatch(
    p: BattleParticipant,
    was: PartySight,
    now: PartySight
): Partial<BattleParticipantPatch> | null {
    const { id } = p.basicInfo;

    const hidden = now.hiddenIds.has(id);

    if (hidden) return was.hiddenIds.has(id) ? null : { unplaced: true };

    const lit = now.litUnseenIds.has(id);

    const place = {
        ...(was.hiddenIds.has(id) && placeOf(p)),
        ...(lit !== was.litUnseenIds.has(id) && { litUnseen: lit }),
    };

    return Object.keys(place).length ? { battleData: place } : null;
}

export function fogFilterDelta(
    full: ClientBattleDelta,
    fog: DeltaFog,
    participants: BattleParticipant[],
    userId: string | null
): ClientBattleDelta {
    const { was, now } = sightsOf(fog, participants);

    const delta = {
        ...full,
        scene: full.scene && {
            ...fogFilterScene(
                full.scene,
                fog,
                { was, now },
                participants,
                userId
            ),
            mapState: playerMapState(full.scene.mapState, fog),
        },
    };

    if (!now.hiddenIds.size && !was.hiddenIds.size) return delta;

    const upserted = delta.upserted.map((p) => seenAs(p, now));

    const upsertedIds = new Set(delta.upserted.map((p) => p.basicInfo.id));

    const patches = new Map(
        delta.patched?.map((patch) => [
            patch.id,
            now.hiddenIds.has(patch.id) ? withoutPosition(patch) : patch,
        ])
    );

    for (const p of participants) {
        const { id } = p.basicInfo;

        const seen = upsertedIds.has(id) ? null : sightPatch(p, was, now);

        if (!seen) continue;

        const { battleData, ...patch } = patches.get(id) ?? { id };

        patches.set(id, {
            ...patch,
            ...seen,
            ...((battleData || seen.battleData) && {
                battleData: { ...battleData, ...seen.battleData },
            }),
        });
    }

    return {
        ...delta,
        upserted,
        ...(patches.size > 0 && { patched: [...patches.values()] }),
    };
}

export function fogRedacted(
    participants: BattleParticipant[],
    sight: PartySight
): BattleParticipant[] {
    return sight.hiddenIds.size
        ? participants.map((p) => seenAs(p, sight))
        : participants;
}
