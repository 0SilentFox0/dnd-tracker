import type { Prisma } from '@prisma/client';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { MAX_MARKERS_PER_MAP } from '@/lib/constants/campaign/world';
import { prisma } from '@/lib/db';
import { ContentError } from '@/lib/server/content/errors';
import { lockWorldMap } from '@/lib/server/world/lock';
import { isMissingRecord } from '@/lib/server/world/map/layer-store';
import { type RemovedWorld, removeSubtree } from '@/lib/server/world/map/write';
import { polygonCentroid } from '@/lib/utils/world/geometry';
import type {
    CreateWorldMarkerData,
    UpdateWorldMarkerData,
} from '@/types/campaign/world';

type OwnedMarker = { id: string; mapId: string; kind: string };

type LayerId = string | null | undefined;

const layerNotFound = () =>
    new ContentError(API_ERRORS.WORLD_LAYER_NOT_FOUND, 404);

export async function assertLayerOnMap(
    layerId: LayerId,
    mapId: string
): Promise<void> {
    if (!layerId) return;

    const layer = await prisma.worldLayer.findFirst({
        where: { id: layerId, mapId },
        select: { id: true },
    });

    if (!layer) throw layerNotFound();
}

async function onLayer<T>(layerId: LayerId, write: () => Promise<T>) {
    try {
        return await write();
    } catch (e) {
        throw layerId && isMissingRecord(e) ? layerNotFound() : e;
    }
}

export async function createWorldMarker(data: CreateWorldMarkerData) {
    const { mapId, layerId } = data;

    await assertLayerOnMap(layerId, mapId);

    const zone = data.kind === 'zone' && data.polygon ? data.polygon : null;

    const { x, y } = zone ? polygonCentroid(zone) : data;

    return onLayer(layerId, () =>
        prisma.$transaction(async (tx) => {
            await lockWorldMap(tx, mapId);

            const { _count, _max } = await tx.worldMarker.aggregate({
                where: { mapId },
                _count: true,
                _max: { sortOrder: true },
            });

            if (_count >= MAX_MARKERS_PER_MAP)
                throw new ContentError(API_ERRORS.WORLD_MARKERS_LIMIT, 409);

            return tx.worldMarker.create({
                data: {
                    mapId,
                    kind: data.kind,
                    x,
                    y,
                    polygon: data.polygon ?? undefined,
                    name: data.name,
                    icon: data.icon ?? null,
                    description: data.description ?? null,
                    color: data.color ?? null,
                    layerId: layerId ?? null,
                    labelMode: data.labelMode ?? null,
                    fillOpacity: data.fillOpacity ?? null,
                    sortOrder: (_max.sortOrder ?? -1) + 1,
                },
            });
        })
    );
}

export async function assertMarkerUpdate(
    owned: OwnedMarker,
    { layerId, polygon }: UpdateWorldMarkerData
): Promise<void> {
    await assertLayerOnMap(layerId, owned.mapId);

    if (owned.kind === 'zone' ? polygon === null : polygon !== undefined)
        throw new ContentError(API_ERRORS.WORLD_POLYGON_INVALID, 400);
}

export async function updateWorldMarker(
    owned: OwnedMarker,
    data: UpdateWorldMarkerData
) {
    await assertMarkerUpdate(owned, data);

    const { x, y, polygon, layerId, ...rest } = data;

    const update: Prisma.WorldMarkerUpdateInput = { ...rest };

    if (layerId !== undefined)
        update.layer = layerId
            ? { connect: { id: layerId } }
            : { disconnect: true };

    if (owned.kind !== 'zone') Object.assign(update, { x, y });
    else if (polygon)
        Object.assign(update, { polygon }, polygonCentroid(polygon));

    return onLayer(layerId, () =>
        prisma.worldMarker.update({
            where: { id: owned.id },
            data: update,
            include: { childMap: { select: { id: true } } },
        })
    );
}

/** A nested map goes with its marker. */
export async function deleteWorldMarker(
    campaignId: string,
    owned: { id: string; childMap: { id: string } | null }
): Promise<RemovedWorld> {
    const remove = () =>
        prisma.worldMarker.delete({ where: { id: owned.id } });

    if (!owned.childMap) {
        await remove();

        return {
            mapIds: [],
            markerIds: [owned.id],
            images: [],
            terrainFiles: [],
        };
    }

    const gone = await removeSubtree(campaignId, owned.childMap.id, remove);

    return { ...gone, markerIds: [owned.id, ...gone.markerIds] };
}
