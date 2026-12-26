import { Prisma, type WorldLayer as LayerRow } from '@prisma/client';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { MAX_WORLD_LAYERS } from '@/lib/constants/campaign/world';
import { prisma } from '@/lib/db';
import type { LayerInput } from '@/lib/utils/world/visibility/player-view';
import type {
    CreateWorldLayerData,
    LayerVisibility,
    LayerZoneLabels,
    WorldLayer,
} from '@/types/campaign/world';

export class WorldLayerError extends Error {
    constructor(readonly code: string) {
        super(code);
    }
}

const toVisibility = (v: string): LayerVisibility =>
    v === 'all' || v === 'heroes' ? v : 'dm';

const toZoneLabels = (v: string | null): LayerZoneLabels =>
    v === 'hidden' ? 'hidden' : 'auto';

const ORDER = [{ sortOrder: 'asc' }, { createdAt: 'asc' }] as const;

const WITH_HEROES = { heroes: { select: { characterId: true } } } as const;

type LayerWithHeroes = LayerRow & { heroes: { characterId: string }[] };

export const toLayerInput = (r: LayerWithHeroes): LayerInput => ({
    id: r.id,
    name: r.name,
    color: r.color,
    visibility: toVisibility(r.visibility),
    heroIds: r.heroes.map((h) => h.characterId),
    imageUrl: r.imageUrl,
    rect: { x: r.imgX, y: r.imgY, w: r.imgW, h: r.imgH },
    opacity: r.opacity,
    icon: r.icon,
    zoneOpacity: r.zoneOpacity,
    zoneLabels: toZoneLabels(r.zoneLabels),
});

export async function listLayerInputsOf(
    mapIds: string[]
): Promise<Map<string, LayerInput[]>> {
    const byMap = new Map<string, LayerInput[]>(mapIds.map((id) => [id, []]));

    if (mapIds.length === 0) return byMap;

    const rows = await prisma.worldLayer.findMany({
        where: { mapId: { in: mapIds } },
        include: WITH_HEROES,
        orderBy: [...ORDER],
    });

    for (const row of rows) byMap.get(row.mapId)?.push(toLayerInput(row));

    return byMap;
}

export const listLayerInputs = async (mapId: string): Promise<LayerInput[]> =>
    (await listLayerInputsOf([mapId])).get(mapId) ?? [];

export const toWorldLayer = (row: LayerWithHeroes): WorldLayer => ({
    id: row.id,
    mapId: row.mapId,
    name: row.name,
    color: row.color,
    visibility: toVisibility(row.visibility),
    heroIds: row.heroes.map((h) => h.characterId),
    sortOrder: row.sortOrder,
    imageUrl: row.imageUrl,
    rect: { x: row.imgX, y: row.imgY, w: row.imgW, h: row.imgH },
    opacity: row.opacity,
    icon: row.icon,
    zoneOpacity: row.zoneOpacity,
    zoneLabels: toZoneLabels(row.zoneLabels),
});

export async function listDmLayers(mapId: string): Promise<WorldLayer[]> {
    const rows = await prisma.worldLayer.findMany({
        where: { mapId },
        include: WITH_HEROES,
        orderBy: [...ORDER],
    });

    return rows.map(toWorldLayer);
}

export async function createLayer(
    mapId: string,
    data: CreateWorldLayerData
): Promise<WorldLayer> {
    const { _count, _max } = await prisma.worldLayer.aggregate({
        where: { mapId },
        _count: true,
        _max: { sortOrder: true },
    });

    if (_count >= MAX_WORLD_LAYERS)
        throw new WorldLayerError(API_ERRORS.WORLD_LAYER_LIMIT);

    const row = await prisma.worldLayer.create({
        data: {
            mapId,
            name: data.name,
            color: data.color ?? null,
            icon: data.icon ?? null,
            zoneOpacity: data.zoneOpacity ?? null,
            zoneLabels: data.zoneLabels ?? null,
            visibility: 'dm',
            sortOrder: (_max.sortOrder ?? -1) + 1,
        },
        include: WITH_HEROES,
    });

    return toWorldLayer(row);
}

// the layer vanished between the ownership check and the write
export const isMissingRecord = (e: unknown) =>
    e instanceof Prisma.PrismaClientKnownRequestError &&
    (e.code === 'P2025' || e.code === 'P2003');
