import type { Prisma } from '@prisma/client';
import { isDeepStrictEqual } from 'node:util';

import {
    chunkRowsWithTiles,
    conflict,
    payloadOf,
    plain,
    type Released,
    tileLayersFromRows,
    toBrief,
} from './shared';

import { prisma } from '@/lib/db';
import type { BattleMapSaveInput } from '@/lib/schemas/battle-maps';
import {
    backgroundOf,
    removeUnreferencedBackgrounds,
} from '@/lib/server/battle-maps/background-cleanup';
import type { BattleMapBrief } from '@/types/battle-map';

export async function pruneMapVersions(
    tx: Prisma.TransactionClient,
    mapId: string,
    current: number
) {
    const pinned = await tx.battleScene.findMany({
        where: { mapId },
        select: { mapVersion: true },
    });

    const keep = pinned.flatMap((b) =>
        b.mapVersion === null ? [] : [b.mapVersion]
    );

    await tx.battleMapVersion.deleteMany({
        where: { mapId, version: { lt: current, notIn: keep } },
    });
}

/** `input.expectedVersion` guards against overwriting a newer save; an identical payload only renames. */
export async function saveMapTx(
    tx: Prisma.TransactionClient,
    mapId: string,
    rawInput: BattleMapSaveInput,
    opts: { artBaked?: boolean; terrainBaked?: boolean } = {}
): Promise<{ brief: BattleMapBrief; released: Released }> {
    const current = await tx.battleMap.findUniqueOrThrow({
        where: { id: mapId },
        select: { mapVersion: true, header: true, campaignId: true },
    });

    const currentHeader = (current.header ?? {}) as {
        artBaked?: unknown;
        terrainBaked?: unknown;
        background?: unknown;
    };

    const keepBaked =
        currentHeader.artBaked === true &&
        rawInput.map.background === currentHeader.background;

    const { artBaked: _drop, terrainBaked: _dropTerrain, terrainAnimUrl: animUrl, ...mapRest } = rawInput.map;

    const baked = opts.artBaked ?? keepBaked;

    const terrainBaked = baked && (opts.terrainBaked ?? (keepBaked && currentHeader.terrainBaked === true));

    const input = {
        ...rawInput,
        map: baked
            ? {
                  ...mapRest,
                  artBaked: true as const,
                  ...(terrainBaked ? { terrainBaked: true as const } : {}),
                  ...(animUrl ? { terrainAnimUrl: animUrl } : {}),
              }
            : mapRest,
    };

    const { header, chunks, headerJson, payloadJson } = payloadOf(input);

    const released: Released = { campaignId: '', urls: [] };

    released.campaignId = current.campaignId;

    released.urls.push(backgroundOf(current.header));

    const base = current.mapVersion;

    if (input.expectedVersion !== base) throw conflict();

    const oldRows = await tx.battleMapChunk.findMany({
        where: { mapId },
        select: { cx: true, cy: true, data: true, tileLayers: true },
    });

    const tileLayers = tileLayersFromRows(oldRows);

    const versionPayload = {
        ...payloadJson,
        tileLayers,
    } as Prisma.InputJsonObject;

    const snapshot = await tx.battleMapVersion.findUnique({
        where: { mapId_version: { mapId, version: base } },
    });

    const snapshotPayload = snapshot
        ? (plain(snapshot.payload) as Record<string, unknown>)
        : null;

    released.urls.push(backgroundOf(snapshotPayload?.header));

    const unchanged =
        !!snapshotPayload &&
        isDeepStrictEqual(
            {
                ...snapshotPayload,
                tileLayers: snapshotPayload.tileLayers ?? {},
            },
            plain(versionPayload)
        );

    const { count } = await tx.battleMap.updateMany({
        where: { id: mapId, mapVersion: base },
        data: unchanged
            ? { name: input.name }
            : {
                  name: input.name,
                  cols: header.cols,
                  rows: header.rows,
                  header: headerJson,
                  mapVersion: { increment: 1 },
              },
    });

    if (count === 0) throw conflict();

    const row = await tx.battleMap.findUniqueOrThrow({
        where: { id: mapId },
    });

    if (unchanged) return { brief: toBrief(row), released };

    await tx.battleMapChunk.deleteMany({ where: { mapId } });

    await tx.battleMapChunk.createMany({
        data: chunkRowsWithTiles(chunks, tileLayers).map((chunk) => ({
            mapId,
            ...chunk,
        })),
    });

    await tx.battleMapVersion.create({
        data: {
            mapId,
            version: row.mapVersion,
            payload: versionPayload,
        },
    });

    await pruneMapVersions(tx, mapId, row.mapVersion);

    return { brief: toBrief(row), released };
}

/** Detaching art: drop the baked flag so SVG walls draw again (new version + snapshot). */
export async function clearArtBakedTx(tx: Prisma.TransactionClient, mapId: string) {
    const current = await tx.battleMap.findUnique({
        where: { id: mapId },
        select: { mapVersion: true, header: true },
    });

    const header = (current?.header ?? {}) as Record<string, unknown>;

    if (!current || (header.artBaked !== true && !('sightBlocked' in header)))
        return;

    const { artBaked: _drop, terrainBaked: _terrain, sightBlocked: _sight, ...rest } = header;

    const base = current.mapVersion;

    const { count } = await tx.battleMap.updateMany({
        where: { id: mapId, mapVersion: base },
        data: {
            header: rest as Prisma.InputJsonObject,
            mapVersion: { increment: 1 },
        },
    });

    if (count === 0) throw conflict();

    const snapshot = await tx.battleMapVersion.findUnique({
        where: { mapId_version: { mapId, version: base } },
    });

    const payload = snapshot
        ? (plain(snapshot.payload) as Record<string, unknown>)
        : {};

    await tx.battleMapVersion.create({
        data: {
            mapId,
            version: base + 1,
            payload: { ...payload, header: rest } as Prisma.InputJsonObject,
        },
    });

    await pruneMapVersions(tx, mapId, base + 1);
}

export async function saveMap(
    mapId: string,
    input: BattleMapSaveInput
): Promise<BattleMapBrief> {
    const { brief, released } = await prisma.$transaction(async (tx) => {
        const drawn =
            (await tx.battleMapArt.count({ where: { mapId } })) > 0 ||
            !!(await tx.terrainArt.findUnique({
                where: { battleMapId: mapId },
                select: { id: true },
            }));

        if (drawn) return saveMapTx(tx, mapId, input);

        const { sightBlocked: _stale, ...map } = input.map;

        return saveMapTx(tx, mapId, { ...input, map });
    });

    await removeUnreferencedBackgrounds(released.campaignId, released.urls);

    return brief;
}
