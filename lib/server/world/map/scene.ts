import { CampaignRole } from '@/lib/constants/campaign/campaigns';
import { prisma } from '@/lib/db';
import { bannersOf, withBanners } from '@/lib/server/world/location/banners';
import { listLayerInputsOf } from '@/lib/server/world/map/layer-store';
import { listNoteRows } from '@/lib/server/world/map/note-store';
import {
    listWorldMaps,
    readWorldMapDetails,
} from '@/lib/server/world/map/store';
import {
    shownMapIdOf,
    toHeroNames,
} from '@/lib/server/world/map/view-handlers';
import { activePlayerHeroes } from '@/lib/server/world/travel/store';
import type {
    ViewSnapshot,
    WorldChange,
    WorldScene,
} from '@/lib/server/world/world-change';
import { mapPath } from '@/lib/utils/world/tree';
import {
    buildWorldView,
    knownMapIds,
} from '@/lib/utils/world/visibility/player-view';
import type { RevealShape } from '@/types/campaign/world';

export type Player = { userId: string; heroIds: string[] };

export const readMembers = (campaignId: string) =>
    prisma.campaignMember.findMany({
        where: { campaignId },
        select: { userId: true, role: true },
    });

type Member = Awaited<ReturnType<typeof readMembers>>[number];

export const isDM = (member: Member) => member.role === CampaignRole.DM;

/** One query per table, however many maps there are. */
export async function readScenes(
    campaignId: string,
    mapIds: string[]
): Promise<{ scenes: WorldScene[]; playerOf: (userId: string) => Player }> {
    const [
        details,
        banners,
        layers,
        notes,
        allMaps,
        positions,
        reveals,
        visited,
        heroes,
        shownMapId,
    ] = await Promise.all([
        readWorldMapDetails(mapIds),
        bannersOf(mapIds),
        listLayerInputsOf(mapIds),
        listNoteRows({ in: mapIds }),
        listWorldMaps(campaignId),
        prisma.worldPosition.findMany({
            where: { campaignId },
            select: { characterId: true, mapId: true, x: true, y: true },
        }),
        prisma.worldReveal.findMany({
            where: { mapId: { in: mapIds } },
            select: { id: true, mapId: true, characterId: true, shape: true },
        }),
        prisma.worldReveal.findMany({
            where: { map: { campaignId } },
            select: { mapId: true, characterId: true },
            distinct: ['mapId', 'characterId'],
        }),
        activePlayerHeroes(campaignId),
        shownMapIdOf(campaignId),
    ]);

    const world = {
        notes,
        allMaps,
        positions,
        visited,
        shownMapId,
        heroNames: toHeroNames(heroes),
        reveals: reveals.map((r) => ({ ...r, shape: r.shape as RevealShape })),
    };

    return {
        scenes: [...details.values()].map(({ map, markers }) => ({
            ...world,
            map,
            markers: withBanners(markers, banners),
            layers: layers.get(map.id) ?? [],
        })),
        playerOf: (userId) => ({
            userId,
            heroIds: heroes.flatMap((h) =>
                h.controlledBy === userId ? [h.id] : []
            ),
        }),
    };
}

export const knowsMap = (scene: WorldScene, heroIds: string[]): boolean =>
    scene.shownMapId === scene.map.id ||
    knownMapIds(
        scene.allMaps,
        heroIds,
        scene.positions,
        [...scene.visited, ...scene.reveals],
        scene.allMaps.find((m) => !m.parentMarkerId)?.id
    ).has(scene.map.id);

/** What the view request would answer this player; null = they do not know the map. */
export const viewOf = (scene: WorldScene, viewer: Player) =>
    knowsMap(scene, viewer.heroIds)
        ? buildWorldView({ ...scene, viewer })
        : null;

export async function snapshotViews(
    campaignId: string,
    mapIds: string[]
): Promise<ViewSnapshot> {
    const [members, { scenes, playerOf }] = await Promise.all([
        readMembers(campaignId),
        readScenes(campaignId, mapIds),
    ]);

    return {
        mapIds,
        views: new Map(
            members
                .filter((m) => !isDM(m))
                .map(({ userId }) => [
                    userId,
                    JSON.stringify(
                        mapIds.map((id) => {
                            const scene = scenes.find((s) => s.map.id === id);

                            return scene
                                ? viewOf(scene, playerOf(userId))
                                : null;
                        })
                    ),
                ])
        ),
    };
}

/**
 * Taken before maps are edited, moved (under `newParentMarkerId`) or deleted. A hero is shown on every
 * map above the one they stand on, so the ancestors are compared too.
 */
export async function treeChange(
    campaignId: string,
    mapIds: string[],
    newParentMarkerId?: string
): Promise<WorldChange> {
    const [maps, parent] = await Promise.all([
        listWorldMaps(campaignId),
        newParentMarkerId
            ? prisma.worldMarker.findUnique({
                  where: { id: newParentMarkerId },
                  select: { mapId: true },
              })
            : null,
    ]);

    const touched = [...mapIds, ...(parent ? [parent.mapId] : [])].flatMap(
        (id) => mapPath(maps, id).map((map) => map.id)
    );

    return {
        kind: 'tree',
        before: await snapshotViews(campaignId, [...new Set(touched)]),
    };
}
