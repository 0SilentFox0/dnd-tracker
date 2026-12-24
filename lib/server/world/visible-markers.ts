import { listLayerInputsOf } from '@/lib/server/world/layer-store';
import { readWorldMapDetails } from '@/lib/server/world/map-store';
import { activePlayerHeroes } from '@/lib/server/world/travel-store';
import { readViewerScope } from '@/lib/server/world/view-handlers';
import { visibleMarkerIds } from '@/lib/utils/world/player-view';

/** Ids of the markers on `mapIds` the player sees on the world map now. */
export async function visibleMarkersOf(
    campaignId: string,
    userId: string,
    mapIds: string[]
) {
    if (!mapIds.length) return new Set<string>();

    const heroIds = (
        await activePlayerHeroes(campaignId, { controlledBy: userId })
    ).map((h) => h.id);

    const { reveals, allowed } = await readViewerScope(campaignId, heroIds);

    const known = [...new Set(mapIds)].filter((id) => allowed.has(id));

    const [details, layers] = await Promise.all([
        readWorldMapDetails(known),
        listLayerInputsOf(known),
    ]);

    return new Set(
        [...details.values()].flatMap(({ map, markers }) => [
            ...visibleMarkerIds({
                map,
                markers,
                layers: layers.get(map.id) ?? [],
                reveals,
                viewer: { userId, heroIds },
            }),
        ])
    );
}
