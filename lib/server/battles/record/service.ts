import { after } from 'next/server';
import { type BattleScene, Prisma } from '@prisma/client';
import { z } from 'zod';

import { applyBattleAudio } from './audio';
import {
    patchBattleSchema,
    type RecordOperation,
    recordSchemas,
} from './schemas';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { battleMapSchema, createBattleSchema } from '@/lib/schemas';
import { storedRecord } from '@/lib/schemas/stored-json';
import type { ActionExecutionContext } from '@/lib/server/assistant/types';
import { lockMapRow } from '@/lib/server/battle-maps/library-service';
import {
    linkedMapFor,
    mapForWrite,
    relinkData,
} from '@/lib/server/battles/record/map';
import {
    assertParticipantSources,
    sourceIdsOf,
} from '@/lib/server/battles/record/participant-sources';
import {
    type BattleRecordPatch,
    recordChanges,
} from '@/lib/server/battles/record/patch';
import { keepTerrainInLastSnapshot } from '@/lib/server/battles/store/write-snapshot';
import { ContentError, parseInput } from '@/lib/server/content/errors';
import { afterContentCommit } from '@/lib/server/content/write-context';
import { clearShowBattle } from '@/lib/server/show/show-store';
import { headerWithZones } from '@/lib/utils/battle/map-storage/header-zones';
import { withoutEdges } from '@/lib/utils/battle/map-storage/persisted-map';
import { toInputJson } from '@/lib/utils/common/records/json';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { BattleAudioCommand } from '@/types/media/audio';

export function requireBattleId(id: string | undefined): string {
    if (!id) throw new ContentError(API_ERRORS.BATTLE_ID_REQUIRED, 400);

    return id;
}

export async function battleRecord(
    campaignId: string,
    battleId: string
): Promise<Omit<BattleScene, 'settlement'>>;
export async function battleRecord<S extends Prisma.BattleSceneSelect>(
    campaignId: string,
    battleId: string,
    select: S
): Promise<Prisma.BattleSceneGetPayload<{ select: S }>>;
export async function battleRecord(
    campaignId: string,
    battleId: string,
    select?: Prisma.BattleSceneSelect
): Promise<unknown> {
    const where = { id: battleId };

    const row = select
        ? await prisma.battleScene.findUnique({
              where,
              select: { ...select, campaignId: true },
          })
        : await prisma.battleScene.findUnique({
              where,
              omit: { settlement: true },
          });

    if (!row || row.campaignId !== campaignId)
        throw new ContentError(API_ERRORS.BATTLE_NOT_FOUND, 404);

    return row;
}

/** HTTP uploads keep their established lifecycle outside the database lock. */
export async function prepareHttpBattleRecord(
    campaignId: string,
    operation: RecordOperation,
    battleId: string | undefined,
    raw: unknown
): Promise<unknown> {
    const data = parseInput(
        recordSchemas[operation] as z.ZodType,
        raw
    ) as Record<string, unknown>;

    if ((operation !== 'create' && operation !== 'patch') || !data.map)
        return data;

    const row =
        operation === 'patch'
            ? await battleRecord(campaignId, requireBattleId(battleId))
            : null;

    return {
        ...data,
        map: await mapForWrite(
            data.map as z.infer<typeof battleMapSchema>,
            campaignId,
            row?.map
        ),
    };
}

type RecordRow = NonNullable<Awaited<ReturnType<typeof battleRecord>>>;

type Scope = {
    campaignId: string;
    execution?: ActionExecutionContext;
    preparedMap: boolean;
};

async function createBattleRecord(
    { campaignId, preparedMap }: Scope,
    input: unknown
) {
    const data = input as z.infer<typeof createBattleSchema>;

    const map = data.mapId
        ? null
        : preparedMap
          ? data.map
          : await mapForWrite(data.map, campaignId);

    await assertParticipantSources(campaignId, data.participants);

    const createScene = (
        db: Pick<Prisma.TransactionClient, 'battleScene'>,
        linked?: Awaited<ReturnType<typeof linkedMapFor>>
    ) => {
        const stored = linked
            ? headerWithZones(linked.header, data.startZones)
            : map
              ? headerWithZones(toInputJson(map), data.startZones)
              : map;

        return db.battleScene.create({
            data: {
                campaignId,
                name: data.name,
                description: data.description,
                status: 'prepared',
                participants: toInputJson(data.participants),
                currentRound: 1,
                currentTurnIndex: 0,
                turnTimerSeconds: data.turnTimerSeconds ?? null,
                ...(stored && { map: stored }),
                ...(linked && {
                    mapId: linked.mapId,
                    mapVersion: linked.version,
                }),
            },
            omit: { settlement: true },
        });
    };

    const { mapId } = data;

    if (!mapId) return createScene(prisma);

    return prisma.$transaction(async (tx) => {
        await lockMapRow(tx, mapId, 'share');

        return createScene(tx, await linkedMapFor(tx, campaignId, mapId));
    });
}

async function deleteBattleRecords(
    { campaignId, execution }: Scope,
    operation: 'delete' | 'clear-history',
    battleId: string | undefined
) {
    const rows =
        operation === 'delete'
            ? [await battleRecord(campaignId, requireBattleId(battleId))]
            : await prisma.battleScene.findMany({
                  where: { campaignId },
                  select: { id: true },
              });

    const result = await prisma.battleScene.deleteMany({
        where: { campaignId, id: { in: rows.map((row) => row.id) } },
    });

    for (const row of rows) {
        if (execution)
            execution.afterCommit({
                key: `${execution.intentId}:battle-delete:${row.id}`,
                kind: 'invalidate',
                payload: {
                    campaignId,
                    battleId: row.id,
                    battleLeftActive: true,
                },
            });
    }

    if (!execution)
        afterContentCommit(() =>
            after(async () => {
                for (const row of rows)
                    await clearShowBattle(campaignId, row.id);
            })
        );

    return operation === 'delete'
        ? { success: true }
        : { success: true, deletedCount: result.count };
}

async function patchBattleRecord(
    { campaignId, preparedMap }: Scope,
    row: RecordRow,
    input: unknown
): Promise<BattleRecordPatch & { mapChanged: boolean }> {
    const {
        map: rawMap,
        mapId: relinkId,
        startZones,
        ...rest
    } = input as z.infer<typeof patchBattleSchema>;

    if (relinkId !== undefined && row.status !== 'prepared')
        throw new ContentError(API_ERRORS.BATTLE_MAP_RELINK_STARTED, 409);

    if (rest.participants)
        await assertParticipantSources(
            campaignId,
            rest.participants,
            sourceIdsOf(row.participants)
        );

    const written = preparedMap
        ? rawMap
        : await mapForWrite(rawMap, campaignId, row.map);

    const pinned =
        storedRecord<BattleMapConfig>().safeParse(row.map).data ?? null;

    const map =
        row.mapId && written && pinned
            ? toInputJson({
                  ...withoutEdges(written),
                  cols: pinned.cols,
                  rows: pinned.rows,
                  blocked: pinned.blocked,
                  sightBlocked: pinned.sightBlocked,
              })
            : row.mapId && written
              ? toInputJson(withoutEdges(written))
              : written;

    const unlink = row.mapId && map === null;

    const zonesOnly = map === undefined && startZones !== undefined && row.map;

    const source = zonesOnly ? row.map : map;

    const header = source ? headerWithZones(source, startZones) : source;

    const { changed, mapChanged, terrainBefore } = recordChanges(
        row,
        rest,
        header
    );

    const save = (
        db: Pick<Prisma.TransactionClient, 'battleScene' | 'battleMapState'>,
        relink?: Awaited<ReturnType<typeof relinkData>>
    ) =>
        db.battleScene.update({
            where: { id: row.id, version: row.version },
            data: {
                ...rest,
                ...(rest.participants && {
                    participants: toInputJson(rest.participants),
                }),
                ...(relink
                    ? {
                          ...relink,
                          map: headerWithZones(relink.map, startZones),
                      }
                    : {
                          ...(header !== undefined && {
                              map: header ?? Prisma.DbNull,
                          }),
                          ...(unlink && { mapId: null, mapVersion: null }),
                      }),
                version: { increment: 1 },
            },
            select: { id: true },
        });

    if (terrainBefore !== undefined)
        await prisma.$transaction(async (tx) => {
            await save(tx);
            await keepTerrainInLastSnapshot(tx, row.id, terrainBefore);
        });
    else if (relinkId === undefined) await save(prisma);
    else
        await prisma.$transaction(async (tx) => {
            if (relinkId) await lockMapRow(tx, relinkId, 'share');

            const relink = await relinkData(
                tx,
                campaignId,
                row,
                pinned,
                relinkId
            );

            await save(tx, relink ?? undefined);

            if (relink && row.mapId !== relinkId)
                await tx.battleMapState.deleteMany({
                    where: { battleId: row.id },
                });
        });

    return {
        id: row.id,
        version: row.version + 1,
        changed,
        mapChanged:
            mapChanged ||
            (relinkId !== undefined && Boolean(relinkId ?? row.mapId)),
    };
}

async function audioBattleRecord(
    { campaignId, execution }: Scope,
    row: RecordRow,
    input: unknown
) {
    const audio = await applyBattleAudio(
        { campaignId, execution },
        row,
        input as BattleAudioCommand
    );

    return { audio };
}

/** Called only inside runGuardedBattleRecordOperation, by HTTP and assistant alike. */
export async function writeBattleRecord(
    campaignId: string,
    operation: RecordOperation,
    battleId: string | undefined,
    raw: unknown,
    execution?: ActionExecutionContext,
    preparedMap = false
) {
    const input = parseInput(recordSchemas[operation] as z.ZodType, raw);

    const scope: Scope = { campaignId, execution, preparedMap };

    if (operation === 'create') return createBattleRecord(scope, input);

    if (operation === 'clear-history' || operation === 'delete')
        return deleteBattleRecords(scope, operation, battleId);

    const row =
        operation === 'audio'
            ? await prisma.battleScene.findFirst({
                  where: { id: requireBattleId(battleId), campaignId },
                  omit: { settlement: true },
              })
            : await battleRecord(campaignId, requireBattleId(battleId));

    if (!row) throw new ContentError(API_ERRORS.NOT_FOUND, 404);

    if (operation === 'patch') return patchBattleRecord(scope, row, input);

    return audioBattleRecord(scope, row, input);
}
