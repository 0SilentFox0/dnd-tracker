import type { Prisma } from '@prisma/client';

import { dmIdsOf } from './dm-ids';
import { readSceneDocs } from './scene-map';

import { BattleStatus } from '@/lib/constants/battle';
import { CampaignRole } from '@/lib/constants/campaign/campaigns';
import { TILE_BY_ID } from '@/lib/constants/tilesets/catalog';
import { parsePlan } from '@/lib/schemas/battle/plan';
import { storedRecord, storedRecordList } from '@/lib/schemas/stored-json';
import { getPinnedGeometry } from '@/lib/server/battle-maps/library-service';
import { getPinnedTileChunks } from '@/lib/server/battle-maps/tiles-service';
import { pendingFromStored } from '@/lib/utils/battle/crit-choice/pending';
import { composeEffectiveMap } from '@/lib/utils/battle/map-storage/effective-map';
import { BattleMapVersionMissingError } from '@/lib/utils/battle/store/errors';
import { openUpgradeCheck } from '@/lib/utils/battle/store/open-upgrade-check';
import { snapshotCache } from '@/lib/utils/battle/store/snapshot-cache';
import {
    participantSnapshotSchema,
    participantStateSchema,
} from '@/lib/utils/battle/store/snapshot-schema';
import { rowToMapState } from '@/lib/utils/battle/store/snapshot-state';
import { joinParticipant } from '@/lib/utils/battle/store/split-participant';
import type {
    BattleDb,
    BattleSceneState,
    LoadedBattle,
    ParticipantColumns,
} from '@/lib/utils/battle/store/types';
import { upgradeStored } from '@/lib/utils/battle/store/upgrade-stored';
import { deriveTileCells } from '@/lib/utils/battle/tiles/derive';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { MODULE_COLUMN_SELECT } from '@/lib/utils/rules/systems/columns/participant-columns';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type {
    BattleParticipant,
    BattlePreparationParticipant,
} from '@/types/battle';
import type {
    BattleMapConfig,
    BattleMapRef,
    BattleMapState,
    MapBase,
} from '@/types/battle/grid';
import type { BattleAudioState } from '@/types/media/audio';

type ParticipantRow = ParticipantColumns & {
    battleId: string;
    snapshot: unknown;
    state: unknown;
    snapshotHash: string;
};

const sceneStateSchema = storedRecord<SystemSlot>();

/** A malformed slot is dropped (the legacy column still applies) instead of failing the whole battle load */
function sceneStateOf(raw: unknown): SystemSlot | undefined {
    if (!raw) return undefined;

    const parsed = sceneStateSchema.safeParse(raw);

    if (parsed.success) return parsed.data;

    console.error('battle scene system_state ignored: not a record');

    return undefined;
}

function rowToParticipant(row: ParticipantRow): BattleParticipant {
    const { battleId, snapshot, state, snapshotHash, ...columns } = row;

    return joinParticipant(
        {
            columns,
            snapshot: participantSnapshotSchema.parse(snapshot),
            state: participantStateSchema.parse(state),
            snapshotHash,
        },
        battleId
    );
}

const PARTICIPANT_ROW_SELECT = {
    id: true,
    battleId: true,
    sourceType: true,
    sourceId: true,
    side: true,
    controlledBy: true,
    orderIndex: true,
    isPending: true,
    extraTurnOf: true,
    currentHp: true,
    tempHp: true,
    maxHp: true,
    ...MODULE_COLUMN_SELECT,
    status: true,
    initiative: true,
    hasUsedAction: true,
    hasUsedBonusAction: true,
    hasUsedReaction: true,
    hasExtraTurn: true,
    state: true,
    snapshotHash: true,
} as const;

/** Snapshots (the bulk of a battle row set) rarely change between actions: only cache misses are read. */
async function withSnapshots(
    db: BattleDb,
    rows: Array<Omit<ParticipantRow, 'snapshot'>>
): Promise<ParticipantRow[]> {
    const known = new Map(
        rows.map((r) => [r.id, snapshotCache.get(r.snapshotHash)])
    );

    const hashes = new Map(rows.map((r) => [r.id, r.snapshotHash]));

    const missing = rows
        .filter((r) => known.get(r.id) === undefined)
        .map((r) => r.id);

    const fetched = missing.length
        ? await db.battleParticipant.findMany({
              where: { id: { in: missing } },
              select: { id: true, snapshot: true, snapshotHash: true },
          })
        : [];

    for (const f of fetched) {
        snapshotCache.remember(f.snapshotHash, f.snapshot);
        known.set(f.id, participantSnapshotSchema.parse(f.snapshot));
        hashes.set(f.id, f.snapshotHash);
    }

    // a participant deleted between the two reads is dropped, like a row the scene query missed
    return rows.flatMap((r) => {
        const snapshot = known.get(r.id);

        return snapshot === undefined
            ? []
            : [
                  {
                      ...r,
                      snapshot,
                      snapshotHash: hashes.get(r.id) ?? r.snapshotHash,
                  },
              ];
    });
}

async function effectiveMapOf(
    base: BattleMapConfig | null,
    ref: BattleMapRef | null,
    state: BattleMapState | null
): Promise<{ map: BattleMapConfig | null; mapBase: MapBase | null }> {
    if (!base) return { map: null, mapBase: null };

    if (!ref)
        return {
            map: composeEffectiveMap(base, state),
            mapBase: {
                ...(base.walls && { walls: base.walls }),
                ...(base.bars && { bars: base.bars }),
            },
        };

    const [library, chunks] = await Promise.all([
        getPinnedGeometry(ref.mapId, ref.version),
        getPinnedTileChunks(ref.mapId, ref.version),
    ]);

    if (!library || !chunks)
        throw new BattleMapVersionMissingError(ref.mapId, ref.version);

    const derived = deriveTileCells(
        {
            chunks,
            cols: base.cols,
            rows: base.rows,
            version: ref.version,
        },
        TILE_BY_ID
    );

    const effective = composeEffectiveMap(base, state, library);

    return {
        map: derived.blocked.size
            ? {
                  ...effective,
                  blocked: [
                      ...new Set([
                          ...(effective.blocked ?? []),
                          ...derived.blocked,
                      ]),
                  ],
              }
            : effective,
        mapBase: { walls: library.walls, bars: library.bars },
    };
}

const campaignSelectFor = (userId: string) =>
    ({
        friendlyFire: true,
        critChoiceByDm: true,
        dmUserId: true,
        members: {
            where: { OR: [{ userId }, { role: CampaignRole.DM }] },
            select: { userId: true, role: true },
        },
    }) satisfies Prisma.CampaignSelect;

/** `stored`: the rows as they were read, only when an upgrade changed something */
function upgradeRows(
    rows: Awaited<ReturnType<typeof withSnapshots>>,
    scene: BattleSceneState,
    rules: Ruleset
) {
    let at = scene;

    const all = rows.map((row) => {
        const read = rowToParticipant(row);

        const upgraded = upgradeStored(read, at, rules);

        at = upgraded.scene;

        return {
            isPending: row.isPending,
            read,
            participant: upgraded.participant,
        };
    });

    const split = (key: 'read' | 'participant') => ({
        participants: all.filter((p) => !p.isPending).map((p) => p[key]),
        pending: all.filter((p) => p.isPending).map((p) => p[key]),
    });

    const upgraded = split('participant');

    const stored = split('read');

    upgraded.participants = openUpgradeCheck(
        upgraded.participants,
        stored.participants,
        scene,
        rules
    );

    const changed = at !== scene || all.some((p) => p.participant !== p.read);

    return {
        scene: at,
        rows: upgraded,
        stored: changed ? stored : undefined,
    };
}

export async function loadBattle(
    db: BattleDb,
    args: { battleId: string; campaignId: string; userId: string }
): Promise<(LoadedBattle & { isMember: boolean }) | null> {
    const row = await db.battleScene.findFirst({
        where: { id: args.battleId, campaignId: args.campaignId },
        select: {
            id: true,
            campaignId: true,
            name: true,
            description: true,
            status: true,
            currentRound: true,
            currentTurnIndex: true,
            version: true,
            eventSeq: true,
            pendingCritChoice: true,
            systemState: true,
            mapId: true,
            mapVersion: true,
            audio: true,
            plan: true,
            startedAt: true,
            turnStartedAt: true,
            turnTimerSeconds: true,
            completedAt: true,
            createdAt: true,
            participants: true,
            battleParticipants: {
                orderBy: { orderIndex: 'asc' },
                select: PARTICIPANT_ROW_SELECT,
            },
            campaign: {
                select: campaignSelectFor(args.userId),
            },
        },
    });

    if (!row) return null;

    const docs = await readSceneDocs(db, args.battleId);

    const storedSceneState = sceneStateOf(row.systemState);

    const scene: BattleSceneState = {
        id: row.id,
        campaignId: row.campaignId,
        status: row.status as BattleStatus,
        round: row.currentRound,
        turnIndex: row.currentTurnIndex,
        version: row.version,
        eventSeq: row.eventSeq,
        pendingChoice: pendingFromStored(row.pendingCritChoice),
        ...(storedSceneState && { sceneState: storedSceneState }),
        startedAt: row.startedAt,
        turnStartedAt: row.turnStartedAt,
        completedAt: row.completedAt,
    };

    const membership = row.campaign.members.find(
        (m) => m.userId === args.userId
    );

    const mapRef =
        row.mapId && row.mapVersion !== null
            ? { mapId: row.mapId, version: row.mapVersion }
            : null;

    const mapState = rowToMapState(docs.mapState);

    const stored = docs.map;

    const [withSnap, { map, mapBase }] = await Promise.all([
        withSnapshots(db, row.battleParticipants),
        effectiveMapOf(stored, mapRef, mapState),
    ]);

    const upgraded = upgradeRows(withSnap, scene, docs.rules);

    return {
        scene: upgraded.scene,
        meta: {
            name: row.name,
            description: row.description,
            setup: storedRecordList<BattlePreparationParticipant>().parse(
                row.participants
            ),
            friendlyFire: row.campaign.friendlyFire ?? false,
            rules: docs.rules,
            critChoiceByDm: row.campaign.critChoiceByDm,
            dmUserIds: dmIdsOf(row.campaign),
            map,
            mapRef,
            mapState,
            mapBase,
            audio: (row.audio ?? null) as BattleAudioState | null,
            plan: parsePlan(row.plan),
            turnTimerSeconds: row.turnTimerSeconds,
            createdAt: row.createdAt,
        },
        ...upgraded.rows,
        ...(upgraded.stored && {
            stored: {
                ...upgraded.stored,
                ...(storedSceneState && { sceneState: storedSceneState }),
            },
        }),
        isDM: membership?.role === CampaignRole.DM,
        isMember: Boolean(membership),
    };
}

export async function loadBattleAccess(
    db: BattleDb,
    args: { battleId: string; campaignId: string; userId: string }
): Promise<{
    version: number;
    status: BattleStatus;
    isMember: boolean;
    isDM: boolean;
} | null> {
    const row = await db.battleScene.findFirst({
        where: { id: args.battleId, campaignId: args.campaignId },
        select: {
            version: true,
            status: true,
            campaign: {
                select: {
                    members: {
                        where: { userId: args.userId },
                        select: { role: true },
                    },
                },
            },
        },
    });

    if (!row) return null;

    const membership = row.campaign.members[0];

    return {
        version: row.version,
        status: row.status as BattleStatus,
        isMember: Boolean(membership),
        isDM: membership?.role === CampaignRole.DM,
    };
}

export async function loadBattleVersion(
    db: BattleDb,
    battleId: string
): Promise<number | null> {
    const row = await db.battleScene.findUnique({
        where: { id: battleId },
        select: { version: true },
    });

    return row?.version ?? null;
}
