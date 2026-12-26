import { MAP_CHANGE_KEYS, mapChange, sightChange } from './map-change';

import type { FogContext } from '@/lib/utils/battle/fog/participant-visibility';
import {
    type PartySight,
    partySightOf,
} from '@/lib/utils/battle/fog/party-sight';
import { placeOf } from '@/lib/utils/battle/fog/place';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import { diffRecord } from '@/lib/utils/battle/grid/diff/record-diff';
import { cellKey, gridOf } from '@/lib/utils/battle/grid/geometry';
import { cellsOf } from '@/lib/utils/battle/grid/occupancy';
import {
    baseDoorsOf,
    diffMapState,
} from '@/lib/utils/battle/map-storage/effective-map';
import { MODE_MAP_KEYS, modeDeltas } from '@/lib/utils/battle/modes/client';
import type { LoadedBattle } from '@/lib/utils/battle/store';
import {
    mapForPlayer,
    type MapViewer,
    playerMap,
    playerMapState,
    withoutLocks,
} from '@/lib/utils/battle/view/redaction/player-map';
import {
    auraChange,
    withoutPlace,
} from '@/lib/utils/battle/view/redaction/redact-participants';
import { isDimmed } from '@/lib/utils/battle/vision/lit-sees';
import { pickKeys } from '@/lib/utils/common/records/pick-keys';
import type { BattleParticipantPatch, ClientBattleDelta } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

export interface DeltaFog {
    before: FogContext;
    after: FogContext;
    beforeParticipants: BattleParticipant[];
}

export const fogContextOf = (
    meta: Pick<LoadedBattle['meta'], 'map' | 'mapState' | 'dmUserIds' | 'rules'>
): FogContext => ({
    map: meta.map,
    fog: meta.mapState?.fog,
    doors: meta.mapState?.doors,
    removedEdges: meta.mapState?.removedEdges,
    dmUserIds: meta.dmUserIds ?? null,
    cellFeet: cellFeetOf(meta.rules),
});

type SceneDelta = ClientBattleDelta['scene'];

const NOTHING: SceneDelta = {} as SceneDelta;

const NO_MAP_CHANGE = pickKeys(NOTHING, MAP_CHANGE_KEYS);

const NO_MODES = pickKeys(NOTHING, MODE_MAP_KEYS);

type Sights = { was: PartySight; now: PartySight };

/** The fog of the DM's hand is laid or lifted: what a player's map is made of changes with it */
const isRecomposed = ({ was, now }: Sights) =>
    (was.mode === 'reveal') !== (now.mode === 'reveal');

/** The party reads the scene again: no difference leads from what the players have to what they get */
export function isReadAgain(
    fog: DeltaFog,
    participants: BattleParticipant[],
    scene: SceneDelta | undefined
): boolean {
    const sight = sightsOf(fog, participants);

    return (
        isRecomposed(sight) ||
        (sight.now.mode === 'reveal' && Boolean(scene?.mapRef))
    );
}

/** Only an eye or a zone of somebody moves what is open under a fog nobody touched; on a dimmed map so does whoever carries light or eyes */
const isUntouched = ({ before, after }: DeltaFog) =>
    before.map === after.map &&
    !isDimmed(after.map) &&
    before.fog === after.fog &&
    !after.map?.sensors &&
    !after.map?.spellZones;

const sameCells = (
    a: ReadonlySet<string> | null,
    b: ReadonlySet<string> | null
) =>
    a === b ||
    (!!a && !!b && a.size === b.size && [...a].every((key) => b.has(key)));

/** A composed map is made of the map, the open cells, whose each one is and who is unseen: with all as before there is nothing to build twice. What the dark shows cannot be compared, so a dimmed map is always built */
const isSameComposed = (
    { before, after, beforeParticipants }: DeltaFog,
    { was, now }: Sights,
    participants: BattleParticipant[]
) =>
    before.map === after.map &&
    !isDimmed(after.map) &&
    was.mode === now.mode &&
    beforeParticipants.length === participants.length &&
    beforeParticipants.every(
        ({ basicInfo }, i) =>
            basicInfo.id === participants[i].basicInfo.id &&
            basicInfo.controlledBy === participants[i].basicInfo.controlledBy
    ) &&
    sameCells(was.visible, now.visible) &&
    sameCells(was.hiddenIds, now.hiddenIds);

/** The records of a map the browser composes itself */
function recordChange(
    scene: SceneDelta,
    [mapBefore, mapAfter]: BattleMapConfig[],
    [had, has]: MapViewer[]
): Partial<SceneDelta> {
    const doors =
        scene.doors &&
        (diffRecord(
            withoutLocks(baseDoorsOf(mapBefore.doors)),
            withoutLocks(baseDoorsOf(mapAfter.doors))
        ) ??
            undefined);

    const before = mapForPlayer(mapBefore, had);

    const after = mapForPlayer(mapAfter, has);

    if (before === mapBefore && after === mapAfter) return { doors };

    return {
        doors,
        ...sightChange(before, after),
        ...NO_MODES,
        ...modeDeltas(before, after),
    };
}

/** Sight and owners move without the map, so it is compared as the viewer had it and as the viewer has it now. */
function fogFilterScene(
    scene: SceneDelta,
    fog: DeltaFog,
    sight: Sights,
    participants: BattleParticipant[],
    userId: string | null
): SceneDelta {
    const { was, now } = sight;

    const had = {
        sight: was,
        participants: fog.beforeParticipants,
        dmUserIds: fog.before.dmUserIds,
        userId,
    };

    const has = {
        sight: now,
        participants,
        dmUserIds: fog.after.dmUserIds,
        userId,
    };

    const { map: mapBefore = null } = fog.before;

    const { map: mapAfter = null } = fog.after;

    if (was.mode === 'reveal' || now.mode === 'reveal') {
        const cut = { ...scene, ...NO_MAP_CHANGE };

        if (isUntouched(fog) || isSameComposed(fog, sight, participants))
            return cut;

        const after = mapAfter && playerMap(mapAfter, has);

        if (isRecomposed(sight)) return { ...cut, map: after };

        const before = mapBefore && playerMap(mapBefore, had);

        return { ...cut, ...mapChange(before, after) };
    }

    if (scene.map !== undefined)
        return {
            ...scene,
            ...NO_MAP_CHANGE,
            map: scene.map && playerMap(scene.map, has),
        };

    if (!mapBefore || !mapAfter) return scene;

    return {
        ...scene,
        ...recordChange(scene, [mapBefore, mapAfter], [had, has]),
    };
}

const sights = new WeakMap<DeltaFog, Sights>();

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

    if (sight.hiddenIds.has(id)) return withoutPlace(p);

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

    const auras = auraChange(p.battleData.activeEffects, hidden);

    if (hidden)
        return was.hiddenIds.has(id)
            ? null
            : { unplaced: true, ...(auras && { battleData: auras }) };

    const lit = now.litUnseenIds.has(id);

    const place = {
        ...(was.hiddenIds.has(id) && { ...placeOf(p), ...auras }),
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
            mapState:
                diffMapState(
                    playerMapState(fog.before, was),
                    playerMapState(fog.after, now)
                ) ?? undefined,
        },
    };

    if (!now.hiddenIds.size && !was.hiddenIds.size) return delta;

    const upserted = delta.upserted.map((p) => seenAs(p, now));

    const upsertedIds = new Set(delta.upserted.map((p) => p.basicInfo.id));

    const patches = new Map(
        delta.patched?.map((patch) => [
            patch.id,
            now.hiddenIds.has(patch.id) ? withoutPlace(patch) : patch,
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
