import { prisma } from '@/lib/db';
import { listWorldMaps } from '@/lib/server/world/map/store';
import { visibleMarkersOf } from '@/lib/server/world/map/visible-markers';
import {
    toTravelKind,
    type TravelRest,
    type WorldTravelEntry,
} from '@/types/campaign/world';

type LogViewer = { userId: string; heroIds: string[] };

/** Without `viewer` = the DM's journal. A player reads only the rows of their heroes and the places they can see. */
export async function readTravelLog(
    campaignId: string,
    limit: number,
    viewer?: LogViewer
): Promise<WorldTravelEntry[]> {
    const rows = await prisma.worldTravelLog.findMany({
        where: {
            campaignId,
            ...(viewer ? { characterIds: { hasSome: viewer.heroIds } } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
    });

    if (rows.length === 0) return [];

    const allowed = viewer ? new Set(viewer.heroIds) : null;

    const characterIds = [
        ...new Set(
            rows
                .flatMap((r) => r.characterIds)
                .filter((id) => !allowed || allowed.has(id))
        ),
    ];

    const markerIds = [
        ...new Set(rows.flatMap((r) => (r.toMarkerId ? [r.toMarkerId] : []))),
    ];

    const [characters, markers, maps, seen] = await Promise.all([
        prisma.character.findMany({
            where: { id: { in: characterIds } },
            select: { id: true, name: true },
        }),
        prisma.worldMarker.findMany({
            where: { id: { in: markerIds } },
            select: { id: true, name: true },
        }),
        listWorldMaps(campaignId),
        viewer &&
            visibleMarkersOf(
                campaignId,
                viewer.userId,
                rows.flatMap((r) => (r.toMarkerId ? [r.mapId] : []))
            ),
    ]);

    const names = new Map(characters.map((c) => [c.id, c.name]));

    const markerNames = new Map(
        markers
            .filter((m) => !seen || seen.has(m.id))
            .map((m) => [m.id, m.name])
    );

    const mapNames = new Map(maps.map((m) => [m.id, m.name]));

    return rows.map((r) => ({
        id: r.id,
        mapId: r.mapId,
        mapName: mapNames.get(r.mapId) ?? '',
        heroes: r.characterIds.flatMap((id) =>
            names.has(id) && (!allowed || allowed.has(id))
                ? [{ id, name: names.get(id) as string }]
                : []
        ),
        from: viewer ? null : (r.from as WorldTravelEntry['from']),
        to: r.to as WorldTravelEntry['to'],
        toMarkerName: r.toMarkerId
            ? (markerNames.get(r.toMarkerId) ?? null)
            : null,
        rest: r.rest as TravelRest,
        kind: toTravelKind(r.kind),
        createdAt: r.createdAt.toISOString(),
    }));
}
