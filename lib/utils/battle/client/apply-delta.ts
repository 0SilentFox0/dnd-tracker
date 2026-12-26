import { BattleStatus } from '@/lib/constants/battle';
import { withoutPosition } from '@/lib/utils/battle/fog/place';
import {
    applyEdgeDiff,
    diffSize,
    EDGE_DIFF_LIMIT,
    EDGE_FIELDS,
} from '@/lib/utils/battle/grid/diff/edge-diff';
import { applyLampDiff } from '@/lib/utils/battle/grid/diff/lamp-diff';
import { applyRecordDiff } from '@/lib/utils/battle/grid/diff/record-diff';
import { applyTerrainDiff } from '@/lib/utils/battle/grid/obstacles/terrain';
import { applyLook } from '@/lib/utils/battle/map-ops/scene-ops';
import { applyMapStateDelta } from '@/lib/utils/battle/map-storage/effective-map';
import {
    mergeModeDeltas,
    MODE_MAP_KEYS,
} from '@/lib/utils/battle/modes/client';
import type {
    BattleParticipantPatch,
    BattleScene,
    ClientBattleDelta,
} from '@/types/api';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';
import type {
    MapLight,
    MapStateDelta,
    RecordDiff,
} from '@/types/battle/grid';

function mergeLog(
    previous: BattleAction[],
    incoming: BattleAction[],
    cancelledFrom?: number
): BattleAction[] {
    const incomingIds = new Set(incoming.map((e) => e.actionIndex));

    const kept = previous.filter(
        (e) =>
            !incomingIds.has(e.actionIndex) &&
            (cancelledFrom === undefined || e.actionIndex < cancelledFrom)
    );

    return [...kept, ...incoming];
}

function mergeSection<T extends object>(
    current: T,
    patch: Partial<T> | undefined
): T {
    return patch ? { ...current, ...patch } : current;
}

function withoutCleared(
    p: BattleParticipant,
    cleared: readonly string[] | undefined
): BattleParticipant {
    if (!cleared?.length) return p;

    const battleData = Object.fromEntries(
        Object.entries(p.battleData).filter(([key]) => !cleared.includes(key))
    ) as BattleParticipant['battleData'];

    return { ...p, battleData };
}

export function mergeParticipantPatch(
    current: BattleParticipant,
    patch: BattleParticipantPatch
): BattleParticipant {
    const { battleData } = withoutCleared(
        patch.unplaced ? withoutPosition(current) : current,
        patch.cleared
    );

    return {
        basicInfo: mergeSection(current.basicInfo, patch.basicInfo),
        abilities: mergeSection(current.abilities, patch.abilities),
        combatStats: mergeSection(current.combatStats, patch.combatStats),
        spellcasting: mergeSection(current.spellcasting, patch.spellcasting),
        battleData: mergeSection(battleData, patch.battleData),
        actionFlags: mergeSection(current.actionFlags, patch.actionFlags),
    };
}

function withRecord(
    map: NonNullable<BattleScene['map']>,
    key: 'spellZones' | 'sensors' | 'wallSegments' | 'doors',
    diff: RecordDiff<unknown>
): NonNullable<BattleScene['map']> {
    const { [key]: current, ...rest } = map;

    const next = applyRecordDiff<unknown>(current, diff);

    return (next ? { ...rest, [key]: next } : rest) as NonNullable<
        BattleScene['map']
    >;
}

function withLights(
    map: NonNullable<BattleScene['map']>,
    lights: MapLight[] | null
): NonNullable<BattleScene['map']> {
    const { lights: _previous, ...rest } = map;

    return lights ? { ...rest, lights } : rest;
}

type Scene = ClientBattleDelta['scene'];

type MapData = NonNullable<BattleScene['map']>;

type MapSection = (scene: Scene) => ((map: MapData) => MapData) | undefined;

function section<K extends keyof Scene>(
    key: K,
    apply: (map: MapData, value: Exclude<Scene[K], undefined>) => MapData
): MapSection {
    return (scene) => {
        const value = scene[key] as Exclude<Scene[K], undefined> | undefined;

        return value === undefined ? undefined : (map) => apply(map, value);
    };
}

// applied in this order: zones and segments first, so the terrain diff's orphan sweep sees them
const MAP_SECTIONS: MapSection[] = [
    section('look', applyLook),
    section('lights', withLights),
    section('lamps', (map, lamps) =>
        withLights(map, applyLampDiff(map.lights ?? [], lamps))
    ),
    section('spellZones', (map, diff) => withRecord(map, 'spellZones', diff)),
    section('sensors', (map, diff) => withRecord(map, 'sensors', diff)),
    section('wallSegments', (map, diff) =>
        withRecord(map, 'wallSegments', diff)
    ),
    section('terrain', applyTerrainDiff),
    ...EDGE_FIELDS.map((key) =>
        section(key, (map, diff) => applyEdgeDiff(map, key, diff))
    ),
    section('doors', (map, diff) => withRecord(map, 'doors', diff)),
];

const patchesOf = (scene: Scene) =>
    MAP_SECTIONS.flatMap((patchOf) => patchOf(scene) ?? []);

export function mergeMapDelta(
    map: BattleScene['map'],
    scene: Scene
): BattleScene['map'] | 'refetch' {
    const modePatched = MODE_MAP_KEYS.some((key) => scene[key] !== undefined);

    if (!map) return modePatched ? 'refetch' : map;

    const merged = patchesOf(scene).reduce((next, patch) => patch(next), map);

    return mergeModeDeltas(merged, scene);
}

function mergeMapState(
    state: BattleScene['mapState'],
    delta: MapStateDelta | undefined
): BattleScene['mapState'] | 'refetch' {
    if (!delta) return state;

    return diffSize(delta.removed) > EDGE_DIFF_LIMIT
        ? 'refetch'
        : applyMapStateDelta(state, delta);
}

export function applyBattleDelta(
    cached: BattleScene,
    delta: ClientBattleDelta
): BattleScene | 'refetch' {
    if (cached.version !== undefined && delta.version <= cached.version)
        return cached;

    if (cached.version === undefined || delta.version !== cached.version + 1)
        return 'refetch';

    const byId = new Map<string, BattleParticipant>(
        cached.initiativeOrder.map((p) => [p.basicInfo.id, p])
    );

    for (const p of delta.upserted) byId.set(p.basicInfo.id, p);

    for (const patch of delta.patched ?? []) {
        const current = byId.get(patch.id);

        if (!current) return 'refetch';

        byId.set(patch.id, mergeParticipantPatch(current, patch));
    }

    for (const id of delta.removed) byId.delete(id);

    const order =
        delta.order ??
        cached.initiativeOrder
            .map((p) => p.basicInfo.id)
            .filter((id) => byId.has(id));

    const initiativeOrder = order
        .map((id) => byId.get(id))
        .filter((p): p is BattleParticipant => p !== undefined);

    const { scene } = delta;

    if (patchesOf(scene).length > 0 && !cached.map)
        return 'refetch';

    const map =
        scene.map !== undefined ? scene.map : mergeMapDelta(cached.map, scene);

    if (map === 'refetch') return 'refetch';

    const mapState = mergeMapState(cached.mapState, scene.mapState);

    if (mapState === 'refetch') return 'refetch';

    const { knowledge: _knowledge, ...withoutKnowledge } = cached;

    return {
        ...(delta.cancelledFrom === undefined ? cached : withoutKnowledge),
        ...(delta.knowledge && { knowledge: delta.knowledge }),
        version: delta.version,
        status: scene.status,
        currentRound: scene.round,
        currentTurnIndex: scene.turnIndex,
        pendingChoice: scene.pendingChoice,
        ...(delta.plan !== undefined && { plan: delta.plan }),
        ...(delta.plan === undefined &&
            delta.planState &&
            cached.plan && {
                plan: { ...cached.plan, state: delta.planState },
            }),
        ...(scene.planHold !== undefined && { planHold: scene.planHold }),
        system:
            scene.system === null ? undefined : (scene.system ?? cached.system),
        ...(map !== cached.map && { map }),
        ...(mapState !== cached.mapState && { mapState }),
        ...(scene.mapRef && { mapRef: scene.mapRef }),
        startedAt:
            scene.startedAt === null
                ? undefined
                : (scene.startedAt ?? cached.startedAt),
        turnStartedAt:
            scene.turnStartedAt === null
                ? undefined
                : (scene.turnStartedAt ?? cached.turnStartedAt),
        completedAt:
            scene.completedAt === null
                ? undefined
                : (scene.completedAt ?? cached.completedAt),
        initiativeOrder,
        pendingSummons: delta.pending ?? cached.pendingSummons,
        participants:
            delta.setup ??
            (scene.status === BattleStatus.PREPARED ? cached.participants : []),
        battleLog: mergeLog(
            cached.battleLog ?? [],
            delta.log,
            delta.cancelledFrom
        ),
        battleLogMode: undefined,
        battleLogCancelledFrom: undefined,
    };
}

export function prependBattleLog(
    cached: BattleScene,
    earlier: BattleAction[]
): BattleScene {
    return { ...cached, battleLog: mergeLog(earlier, cached.battleLog ?? []) };
}

export function acceptFullBattle(
    cached: BattleScene | undefined,
    incoming: BattleScene
): BattleScene {
    if (
        cached?.version !== undefined &&
        incoming.version !== undefined &&
        incoming.version < cached.version
    )
        return cached;

    const incomingLog = incoming.battleLog ?? [];

    const windowStart = Math.min(...incomingLog.map((e) => e.actionIndex));

    const cachedLog =
        cached?.startedAt === incoming.startedAt
            ? (cached?.battleLog ?? [])
            : [];

    const overlaps = cachedLog.some((e) => e.actionIndex === windowStart);

    const older = overlaps
        ? cachedLog.filter((e) => e.actionIndex < windowStart && !e.isCancelled)
        : [];

    return {
        ...incoming,
        battleLog: [...older, ...incomingLog],
        isDM: incoming.isDM ?? cached?.isDM,
        userRole: incoming.userRole ?? cached?.userRole,
        campaign: incoming.campaign ?? cached?.campaign,
    };
}
