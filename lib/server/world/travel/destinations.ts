import { prisma } from '@/lib/db';
import { listLayerInputsOf } from '@/lib/server/world/map/layer-store';
import {
    listWorldMaps,
    readWorldMapDetails,
    toWorldMap,
    toWorldMarker,
} from '@/lib/server/world/map/store';
import { readViewerScope } from '@/lib/server/world/map/view-handlers';
import { activePlayerHeroes } from '@/lib/server/world/travel/store';
import {
    isEmptyPlaceholder,
    visibleMarkerIds,
} from '@/lib/utils/world/visibility/player-view';
import type { TravelDestinations, WorldMarker } from '@/types/campaign/world';

type Viewer = { userId: string; isDM: boolean };

const isPlace = (m: WorldMarker) =>
    m.kind === 'point' && !!m.name.trim() && !isEmptyPlaceholder(m);

const toPlace = ({ id, name, x, y }: WorldMarker) => ({ id, name, x, y });

/** null for a DM: nothing on the world map is hidden from them. */
async function playerScope(
    campaignId: string,
    characterId: string,
    viewer: Viewer
) {
    if (viewer.isDM) return null;

    const own = await activePlayerHeroes(campaignId, {
        controlledBy: viewer.userId,
    });

    const heroIds = [...new Set([characterId, ...own.map((h) => h.id)])];

    return {
        ...(await readViewerScope(campaignId, heroIds)),
        viewer: { userId: viewer.userId, heroIds },
    };
}

export async function travelDestinationsFor(
    campaignId: string,
    characterId: string,
    viewer: Viewer
): Promise<TravelDestinations> {
    const scope = await playerScope(campaignId, characterId, viewer);

    const summaries = scope
        ? scope.allMaps.filter((m) => scope.allowed.has(m.id))
        : await listWorldMaps(campaignId);

    const ids = summaries.map((m) => m.id);

    const [details, layers] = await Promise.all([
        readWorldMapDetails(ids),
        listLayerInputsOf(scope ? ids : []),
    ]);

    const maps = summaries.flatMap(({ id, name }) => {
        const detail = details.get(id);

        if (!detail) return [];

        const visible =
            scope &&
            visibleMarkerIds({
                map: detail.map,
                markers: detail.markers,
                layers: layers.get(id) ?? [],
                reveals: scope.reveals,
                viewer: scope.viewer,
            });

        const markers = detail.markers
            .filter((k) => isPlace(k) && (!visible || visible.has(k.id)))
            .map(toPlace);

        return markers.length ? [{ id, name, markers }] : [];
    });

    return { maps };
}

export async function knownDestination(
    campaignId: string,
    characterId: string,
    viewer: Viewer,
    markerId: string
) {
    const row = await prisma.worldMarker.findFirst({
        where: { id: markerId, map: { campaignId } },
        include: { map: true, childMap: { select: { id: true } } },
    });

    if (!row) return null;

    const marker = toWorldMarker(row);

    if (!isPlace(marker)) return null;

    const scope = await playerScope(campaignId, characterId, viewer);

    if (scope) {
        if (!scope.allowed.has(row.mapId)) return null;

        const layers = await listLayerInputsOf([row.mapId]);

        const visible = visibleMarkerIds({
            map: toWorldMap(row.map),
            markers: [marker],
            layers: layers.get(row.mapId) ?? [],
            reveals: scope.reveals,
            viewer: scope.viewer,
        });

        if (!visible.has(marker.id)) return null;
    }

    const { id, revealRadius, width, height } = row.map;

    return {
        dest: { id, revealRadius, width, height },
        marker: toPlace(marker),
        layerId: marker.layerId,
    };
}
