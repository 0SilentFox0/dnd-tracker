import type {
    WorldMap as WorldMapRow,
    WorldMarker as WorldMarkerRow,
} from '@prisma/client';

import { prisma } from '@/lib/db';
import { subtreeMapIds } from '@/lib/utils/world/tree';
import type {
    Polygon,
    WorldMap,
    WorldMapDetail,
    WorldMapSummary,
    WorldMarker,
    ZoneLabelMode,
} from '@/types/campaign/world';

type MapRow = WorldMapRow & { parentMarker?: { mapId: string } | null };
type MarkerRow = WorldMarkerRow & { childMap?: { id: string } | null };

export const toWorldMap = (row: MapRow): WorldMap => ({
    id: row.id,
    name: row.name,
    parentMarkerId: row.parentMarkerId,
    parentMapId: row.parentMarker?.mapId ?? null,
    imageUrl: row.imageUrl,
    width: row.width,
    height: row.height,
    fogEnabled: row.fogEnabled,
    revealRadius: row.revealRadius,
    entryX: row.entryX,
    entryY: row.entryY,
    updatedAt: row.updatedAt.toISOString(),
});

const toLabelMode = (v: string | null): ZoneLabelMode | null =>
    v === 'auto' || v === 'hidden' || v === 'always' ? v : null;

export const toWorldMarker = (row: MarkerRow): WorldMarker => ({
    id: row.id,
    mapId: row.mapId,
    kind: row.kind === 'zone' ? 'zone' : 'point',
    x: row.x,
    y: row.y,
    polygon: (row.polygon as Polygon | null) ?? null,
    name: row.name,
    icon: row.icon,
    color: row.color,
    dmNote: row.dmNote,
    description: row.description,
    alwaysVisible: row.alwaysVisible,
    sortOrder: row.sortOrder,
    childMapId: row.childMap?.id ?? null,
    layerId: row.layerId,
    labelMode: toLabelMode(row.labelMode),
    fillOpacity: row.fillOpacity,
});

const toSummary = ({
    id,
    name,
    parentMarkerId,
    parentMapId,
    imageUrl,
    width,
    height,
}: WorldMap): WorldMapSummary => ({
    id,
    name,
    parentMarkerId,
    parentMapId,
    imageUrl,
    width,
    height,
});

export async function listWorldMaps(
    campaignId: string
): Promise<WorldMapSummary[]> {
    const rows = await prisma.worldMap.findMany({
        where: { campaignId },
        include: { parentMarker: { select: { mapId: true } } },
        orderBy: { createdAt: 'asc' },
    });

    return rows.map((row) => toSummary(toWorldMap(row)));
}

type StoredMapDetail = WorldMapDetail & { campaignId: string };

const DETAIL_INCLUDE = {
    parentMarker: { select: { mapId: true } },
    markers: {
        include: { childMap: { select: { id: true } } },
        orderBy: { sortOrder: 'asc' },
    },
} as const;

const toDetail = (row: MapRow & { markers: MarkerRow[] }): StoredMapDetail => ({
    campaignId: row.campaignId,
    map: toWorldMap(row),
    markers: row.markers.map(toWorldMarker),
});

export async function readWorldMapDetail(
    mapId: string
): Promise<StoredMapDetail | null> {
    const row = await prisma.worldMap.findUnique({
        where: { id: mapId },
        include: DETAIL_INCLUDE,
    });

    return row && toDetail(row);
}

export async function readWorldMapDetails(
    mapIds: string[]
): Promise<Map<string, StoredMapDetail>> {
    if (mapIds.length === 0) return new Map();

    const rows = await prisma.worldMap.findMany({
        where: { id: { in: mapIds } },
        include: DETAIL_INCLUDE,
    });

    return new Map(rows.map((row) => [row.id, toDetail(row)]));
}

export async function worldImageInUse(campaignId: string, imageUrl: string) {
    const [maps, layers] = await Promise.all([
        prisma.worldMap.count({ where: { campaignId, imageUrl } }),
        prisma.worldLayer.count({ where: { imageUrl, map: { campaignId } } }),
    ]);

    return maps + layers > 0;
}

/** Terrain of any map, also of another campaign: a mask, an animation or a bake. */
export async function terrainFileInUse(url: string) {
    const count = await prisma.terrainArt.count({
        where: {
            OR: [
                { animUrl: url },
                { bakedUrl: url },
                { scene: { path: ['masks'], array_contains: [url] } },
            ],
        },
    });

    return count > 0;
}

export async function orphanedImagesOfSubtree(
    campaignId: string,
    rootMapId: string
): Promise<string[]> {
    const [rows, layers] = await Promise.all([
        prisma.worldMap.findMany({
            where: { campaignId },
            select: {
                id: true,
                imageUrl: true,
                parentMarker: { select: { mapId: true } },
            },
        }),
        prisma.worldLayer.findMany({
            where: { map: { campaignId }, imageUrl: { not: null } },
            select: { mapId: true, imageUrl: true },
        }),
    ]);

    const inTree = new Set(
        subtreeMapIds(
            rows.map((r) => ({
                id: r.id,
                parentMapId: r.parentMarker?.mapId ?? null,
            })),
            rootMapId
        )
    );

    const images = [
        ...rows.map((r) => ({ inTree: inTree.has(r.id), url: r.imageUrl })),
        ...layers.map((l) => ({
            inTree: inTree.has(l.mapId),
            url: l.imageUrl,
        })),
    ];

    const usedOutside = new Set(
        images.filter((i) => !i.inTree).map((i) => i.url)
    );

    return [
        ...new Set(
            images
                .filter((i) => i.inTree && i.url && !usedOutside.has(i.url))
                .map((i) => i.url as string)
        ),
    ];
}

/** Mask and animation files of the terrain painted on the subtree's maps. */
export async function terrainFilesOfSubtree(
    campaignId: string,
    rootMapId: string
): Promise<string[]> {
    const rows = await prisma.worldMap.findMany({
        where: { campaignId },
        select: { id: true, parentMarker: { select: { mapId: true } } },
    });

    const ids = subtreeMapIds(
        rows.map((r) => ({ id: r.id, parentMapId: r.parentMarker?.mapId ?? null })),
        rootMapId
    );

    const art = await prisma.terrainArt.findMany({
        where: { worldMapId: { in: ids } },
        select: { scene: true, animUrl: true },
    });

    return art.flatMap((a) => [
        ...((a.scene as { masks?: string[] } | null)?.masks ?? []),
        ...(a.animUrl ? [a.animUrl] : []),
    ]);
}
