import type { Prisma } from '@prisma/client';

import { assembleGeometry, type MapGeometry, memoGeometry } from '../assemble';
import { type Header, type OwnedBattleMap, toBrief } from './shared';

import { prisma } from '@/lib/db';
import { storedRecord } from '@/lib/schemas/stored-json';
import { isPreviewSafeBackground } from '@/lib/utils/battle/grid/map-editor';
import type { BattleMapBrief } from '@/types/battle-map';

export async function listMaps(campaignId: string): Promise<BattleMapBrief[]> {
    const rows = await prisma.battleMap.findMany({
        where: { campaignId },
        orderBy: { updatedAt: 'desc' },
        select: {
            id: true,
            name: true,
            cols: true,
            rows: true,
            mapVersion: true,
            updatedAt: true,
            header: true,
            art: { select: { bakedUrl: true } },
            terrain: { select: { bakedUrl: true, animUrl: true } },
        },
    });

    return rows.map(({ art, terrain, ...row }) => {
        const baked = [terrain?.bakedUrl, art?.bakedUrl].find(isPreviewSafeBackground);

        return {
            ...toBrief(row),
            thumbnailUrl: baked ?? null,
            terrainBakedUrl: terrain?.bakedUrl ?? null,
            terrainAnimUrl: terrain?.animUrl ?? null,
        };
    });
}

export interface BattleMapMeta {
    campaignId: string;
    version: number;
    cols: number;
    rows: number;
    header: Header;
}

type MapDb = Pick<Prisma.TransactionClient, 'battleMap'>;

/** Ownership and current version without loading any geometry. */
export async function getMapMeta(
    mapId: string,
    db: MapDb = prisma
): Promise<BattleMapMeta | null> {
    const row = await db.battleMap.findUnique({
        where: { id: mapId },
        select: {
            campaignId: true,
            mapVersion: true,
            cols: true,
            rows: true,
            header: true,
        },
    });

    return row
        ? {
              campaignId: row.campaignId,
              version: row.mapVersion,
              cols: row.cols,
              rows: row.rows,
              header: storedRecord<Header>().parse(row.header),
          }
        : null;
}

async function loadVersionGeometry(
    mapId: string,
    version: number
): Promise<MapGeometry | null> {
    const snapshot = await prisma.battleMapVersion.findUnique({
        where: { mapId_version: { mapId, version } },
    });

    if (!snapshot) return null;

    const payload = storedRecord<{
        header: Header;
        chunks: Record<string, string>;
    }>().parse(snapshot.payload);

    return assembleGeometry(payload.header, payload.chunks);
}

/** A battle pinned (mapId, version) proves the map exists, so the memo is probed before any row is read. */
export async function getPinnedGeometry(
    mapId: string,
    version: number
): Promise<MapGeometry | null> {
    return memoGeometry(mapId, version, () =>
        loadVersionGeometry(mapId, version)
    );
}

/** `version` omitted = current; older versions come from the snapshot rows. */
export async function getMap(
    mapId: string,
    version?: number,
    attempt = 0
): Promise<OwnedBattleMap | null> {
    const row = await prisma.battleMap.findUnique({ where: { id: mapId } });

    if (!row) return null;

    const target = version ?? row.mapVersion;

    if (target > row.mapVersion) return null;

    const geometry = await memoGeometry(mapId, target, () =>
        loadVersionGeometry(mapId, target)
    );

    // A concurrent save pruned the version we read as current: retry against the fresh row.
    if (!geometry && version === undefined && attempt < 2)
        return getMap(mapId, undefined, attempt + 1);

    if (!geometry) return null;

    return {
        ...toBrief(row),
        version: target,
        cols: geometry.map.cols,
        rows: geometry.map.rows,
        campaignId: row.campaignId,
        ...geometry,
    };
}
