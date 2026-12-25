import { Prisma } from '@prisma/client';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { ContentError } from '@/lib/server/content/errors';
import { assertWorldMapRoom } from '@/lib/server/world/map-room';
import {
    orphanedImagesOfSubtree,
    terrainFilesOfSubtree,
    worldImageInUse,
} from '@/lib/server/world/map-store';
import { ownedWorldMapPath } from '@/lib/supabase/world-map-storage';
import { subtreeMapIds } from '@/lib/utils/world/tree';
import type { CreateWorldMapData, UpdateWorldMapData } from '@/types/world';

type Db = Pick<Prisma.TransactionClient, 'worldMarker' | 'worldMap'>;

type OwnedMap = {
    id: string;
    imageUrl: string;
    parentMarkerId: string | null;
};

/** What a deletion took with it: the show and the storage are cleaned up after the commit. */
export type RemovedWorld = {
    mapIds: string[];
    markerIds: string[];
    images: string[];
    terrainFiles: string[];
};

const WITH_PARENT = { parentMarker: { select: { mapId: true } } } as const;

const nestedExists = () =>
    new ContentError(API_ERRORS.WORLD_NESTED_EXISTS, 409);

const isDuplicate = (e: unknown) =>
    e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';

export const findMarker = (markerId: string, db: Db = prisma) =>
    db.worldMarker
        .findUnique({
            where: { id: markerId },
            include: {
                map: { select: { campaignId: true } },
                childMap: { select: { id: true } },
            },
        })
        .then((m) => m && { ...m, campaignId: m.map.campaignId });

async function parentMarkerOf(db: Db, campaignId: string, markerId: string) {
    const marker = await findMarker(markerId, db);

    if (!marker) throw new ContentError(API_ERRORS.WORLD_MARKER_NOT_FOUND, 404);

    if (marker.campaignId !== campaignId)
        throw new ContentError(API_ERRORS.FORBIDDEN, 403);

    return marker;
}

function assertOwnImage(campaignId: string, imageUrl: string) {
    if (!ownedWorldMapPath(campaignId, imageUrl))
        throw new ContentError(API_ERRORS.WORLD_IMAGE_FOREIGN, 400);
}

export async function assertMapCreate(
    campaignId: string,
    data: CreateWorldMapData
): Promise<void> {
    assertOwnImage(campaignId, data.imageUrl);

    if (data.parentMarkerId) {
        const marker = await parentMarkerOf(
            prisma,
            campaignId,
            data.parentMarkerId
        );

        if (marker.childMap) throw nestedExists();

        return;
    }

    const root = await prisma.worldMap.findFirst({
        where: { campaignId, parentMarkerId: null },
        select: { id: true },
    });

    if (root) throw new ContentError(API_ERRORS.WORLD_ROOT_EXISTS, 409);
}

export async function createWorldMap(
    campaignId: string,
    data: CreateWorldMapData
) {
    await assertMapCreate(campaignId, data);

    try {
        return await prisma.$transaction(async (tx) => {
            await assertWorldMapRoom(tx, campaignId);

            return tx.worldMap.create({
                data: {
                    campaignId,
                    name: data.name,
                    imageUrl: data.imageUrl,
                    width: data.width,
                    height: data.height,
                    parentMarkerId: data.parentMarkerId ?? null,
                },
                include: WITH_PARENT,
            });
        });
    } catch (e) {
        if (!isDuplicate(e)) throw e;

        throw data.parentMarkerId
            ? nestedExists()
            : new ContentError(API_ERRORS.WORLD_ROOT_EXISTS, 409);
    }
}

async function mapTree(campaignId: string, db: Db = prisma) {
    const rows = await db.worldMap.findMany({
        where: { campaignId },
        select: { id: true, ...WITH_PARENT },
    });

    return rows.map((r) => ({
        id: r.id,
        parentMapId: r.parentMarker?.mapId ?? null,
    }));
}

async function assertMove(
    db: Db,
    campaignId: string,
    owned: OwnedMap,
    parentMarkerId: string
) {
    if (owned.parentMarkerId === null)
        throw new ContentError(API_ERRORS.WORLD_ROOT_IMMOVABLE, 409);

    const marker = await parentMarkerOf(db, campaignId, parentMarkerId);

    if (marker.childMap && marker.childMap.id !== owned.id)
        throw nestedExists();

    const subtree = subtreeMapIds(await mapTree(campaignId, db), owned.id);

    if (subtree.includes(marker.mapId))
        throw new ContentError(API_ERRORS.WORLD_MOVE_CYCLE, 409);
}

const newImageOf = (owned: OwnedMap, data: UpdateWorldMapData) =>
    data.imageUrl !== owned.imageUrl ? data.imageUrl : undefined;

export async function assertMapUpdate(
    campaignId: string,
    owned: OwnedMap,
    data: UpdateWorldMapData,
    db: Db = prisma
): Promise<void> {
    const newImage = newImageOf(owned, data);

    if (newImage !== undefined) assertOwnImage(campaignId, newImage);

    if (data.parentMarkerId !== undefined)
        await assertMove(db, campaignId, owned, data.parentMarkerId);
}

/** `released` = the old picture, when nothing shows it any more. */
export async function updateWorldMap(
    campaignId: string,
    owned: OwnedMap,
    data: UpdateWorldMapData
) {
    try {
        const row = await prisma.$transaction(async (tx) => {
            if (data.parentMarkerId !== undefined)
                await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${campaignId}))`;

            await assertMapUpdate(campaignId, owned, data, tx);

            return tx.worldMap.update({
                where: { id: owned.id },
                data,
                include: WITH_PARENT,
            });
        });

        const released =
            newImageOf(owned, data) !== undefined &&
            !(await worldImageInUse(campaignId, owned.imageUrl));

        return { row, released: released ? [owned.imageUrl] : [] };
    } catch (e) {
        throw isDuplicate(e) ? nestedExists() : e;
    }
}

export async function subtreeTargets(campaignId: string, rootMapId: string) {
    const mapIds = subtreeMapIds(await mapTree(campaignId), rootMapId);

    const markers = await prisma.worldMarker.findMany({
        where: { mapId: { in: mapIds } },
        select: { id: true },
    });

    return { mapIds, markerIds: markers.map((m) => m.id) };
}

/** Reads what the subtree holds, then lets `remove` delete it. */
export async function removeSubtree(
    campaignId: string,
    rootMapId: string,
    remove: () => Promise<unknown>
): Promise<RemovedWorld> {
    const [targets, images, terrainFiles] = await Promise.all([
        subtreeTargets(campaignId, rootMapId),
        orphanedImagesOfSubtree(campaignId, rootMapId),
        terrainFilesOfSubtree(campaignId, rootMapId),
    ]);

    await remove();

    return { ...targets, images, terrainFiles };
}

export const deleteWorldMap = (campaignId: string, mapId: string) =>
    removeSubtree(campaignId, mapId, () =>
        prisma.worldMap.delete({ where: { id: mapId } })
    );
