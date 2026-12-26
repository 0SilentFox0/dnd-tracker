import { after, NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import {
    createWorldMapSchema,
    updateWorldMapSchema,
} from '@/lib/schemas/campaign/world';
import { clearShowWorld } from '@/lib/server/show/show-store';
import { bannersOf, withBanners } from '@/lib/server/world/location/banners';
import { listEnemies } from '@/lib/server/world/location/enemy-store';
import { listDmLayers } from '@/lib/server/world/map/layer-store';
import { listPublicMapNotes } from '@/lib/server/world/map/note-store';
import { treeChange } from '@/lib/server/world/map/scene';
import {
    listWorldMaps,
    readWorldMapDetail,
    toWorldMap,
} from '@/lib/server/world/map/store';
import {
    createWorldMap,
    deleteWorldMap,
    findMarker,
    type RemovedWorld,
    updateWorldMap,
} from '@/lib/server/world/map/write';
import { terrainAnimUrlFor } from '@/lib/server/world/terrain-anim-url';
import { listHeroesOnMap } from '@/lib/server/world/travel/store';
import { publishWorldChanged } from '@/lib/server/world/world-events';
import {
    removeTerrainMaskFiles,
    removeWorldMapFiles,
} from '@/lib/supabase/storage/world-map-storage';
import { withDM } from '@/lib/utils/api/access/as-dm';
import { loadOwned } from '@/lib/utils/api/access/load-owned';
import { parseBody } from '@/lib/utils/api/request/parse-body';

export const ownedMap = (campaignId: string, mapId: string) =>
    loadOwned(
        prisma.worldMap.findUnique({ where: { id: mapId } }),
        campaignId,
        API_ERRORS.WORLD_MAP_NOT_FOUND
    );

export const ownedMarker = (campaignId: string, markerId: string) =>
    loadOwned(
        findMarker(markerId),
        campaignId,
        API_ERRORS.WORLD_MARKER_NOT_FOUND
    );

export function clearShowAfterDelete(
    campaignId: string,
    gone: { mapIds: string[]; markerIds: string[] }
) {
    after(() => clearShowWorld(campaignId, gone));
}

export function cleanUpRemoved(campaignId: string, gone: RemovedWorld) {
    const { mapIds, markerIds, images, terrainFiles } = gone;

    if (images.length > 0) after(() => removeWorldMapFiles(campaignId, images));

    if (terrainFiles.length > 0)
        after(() => removeTerrainMaskFiles(campaignId, terrainFiles));

    clearShowAfterDelete(campaignId, { mapIds, markerIds });
}

export function listWorldMapsHandler(campaignId: string) {
    return withDM(campaignId, 'list world maps', async () =>
        NextResponse.json(await listWorldMaps(campaignId))
    );
}

export function createWorldMapHandler(req: Request, campaignId: string) {
    return withDM(campaignId, 'create world map', async () => {
        const body = await parseBody(createWorldMapSchema, req);

        if (body instanceof NextResponse) return body;

        const created = await createWorldMap(campaignId, body);

        return NextResponse.json(toWorldMap(created), { status: 201 });
    });
}

export function getWorldMapHandler(campaignId: string, mapId: string) {
    return withDM(campaignId, 'get world map', async (access) => {
        const detail = await loadOwned(
            readWorldMapDetail(mapId),
            campaignId,
            API_ERRORS.WORLD_MAP_NOT_FOUND
        );

        if (detail instanceof NextResponse) return detail;

        const [banners, heroes, notes, enemies, layers, animUrl] = await Promise.all([
            bannersOf([mapId]),
            listHeroesOnMap(campaignId, mapId),
            listPublicMapNotes(mapId, access.userId),
            listEnemies(mapId),
            listDmLayers(mapId),
            terrainAnimUrlFor(mapId, detail.map.imageUrl),
        ]);

        return NextResponse.json({
            map: animUrl ? { ...detail.map, animUrl } : detail.map,
            markers: withBanners(detail.markers, banners),
            heroes,
            notes,
            enemies,
            layers,
        });
    });
}

export function updateWorldMapHandler(
    req: Request,
    campaignId: string,
    mapId: string
) {
    return withDM(campaignId, 'update world map', async () => {
        const owned = await ownedMap(campaignId, mapId);

        if (owned instanceof NextResponse) return owned;

        const body = await parseBody(updateWorldMapSchema, req);

        if (body instanceof NextResponse) return body;

        const change = await treeChange(
            campaignId,
            [mapId],
            body.parentMarkerId
        );

        const { row, released } = await updateWorldMap(campaignId, owned, body);

        if (released.length > 0)
            after(() => removeWorldMapFiles(campaignId, released));

        publishWorldChanged(campaignId, mapId, change);

        return NextResponse.json(toWorldMap(row));
    });
}

export function deleteWorldMapHandler(campaignId: string, mapId: string) {
    return withDM(campaignId, 'delete world map', async () => {
        const owned = await ownedMap(campaignId, mapId);

        if (owned instanceof NextResponse) return owned;

        const change = await treeChange(campaignId, [mapId]);

        cleanUpRemoved(campaignId, await deleteWorldMap(campaignId, mapId));
        publishWorldChanged(campaignId, null, change);

        return NextResponse.json({ ok: true });
    });
}
