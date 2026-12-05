import { prisma } from '@/lib/db';
import { listLayerInputs } from '@/lib/server/world/layer-store';
import { toWorldMap, toWorldMarker } from '@/lib/server/world/map-store';
import { activePlayerHeroes } from '@/lib/server/world/travel-store';
import { readViewerScope } from '@/lib/server/world/view-handlers';
import {
    isEmptyPlaceholder,
    visibleMarkerIds,
} from '@/lib/utils/world/player-view';

/** Same fog / layer / alwaysVisible / known-map rules as `buildWorldView`. */
export async function markerVisibleToPlayer(
    campaignId: string,
    markerId: string,
    viewer: { userId: string; isDemo?: boolean }
): Promise<boolean> {
    const row = await prisma.worldMarker.findUnique({
        where: { id: markerId },
        include: { map: true, childMap: { select: { id: true } } },
    });

    if (!row || row.map.campaignId !== campaignId) return false;

    const heroes = await activePlayerHeroes(campaignId, {
        controlledBy: viewer.userId,
    });

    const heroIds = heroes.map((h) => h.id);

    const [scope, shown] = await Promise.all([
        readViewerScope(campaignId, heroIds),
        prisma.campaignShow.findUnique({
            where: { campaignId },
            select: { world: true },
        }),
    ]);

    const shownMapId = (shown?.world as { mapId?: string } | null)?.mapId;

    const known =
        viewer.isDemo ||
        row.mapId === shownMapId ||
        scope.allowed.has(row.mapId);

    if (!known) return false;

    const marker = toWorldMarker(row);

    if (isEmptyPlaceholder(marker)) return false;

    const layers = await listLayerInputs(row.mapId);

    return visibleMarkerIds({
        map: toWorldMap(row.map),
        markers: [marker],
        layers,
        reveals: scope.reveals,
        viewer: { userId: viewer.userId, heroIds },
    }).has(markerId);
}
