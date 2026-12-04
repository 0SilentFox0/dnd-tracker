import { prisma } from '@/lib/db';
import { listLayerInputs } from '@/lib/server/world/layer-store';
import {
    listWorldMaps,
    readWorldMapDetail,
} from '@/lib/server/world/map-store';
import { readViewerScope } from '@/lib/server/world/view-handlers';
import { activePlayerHeroes } from '@/lib/server/world/travel-store';
import {
    isEmptyPlaceholder,
    visibleMarkerIds,
} from '@/lib/utils/world/player-view';
import type { TravelDestinations } from '@/types/world';

export async function travelDestinationsFor(
    campaignId: string,
    characterId: string,
    viewer: { userId: string; isDM: boolean }
): Promise<TravelDestinations> {
    const own = viewer.isDM
        ? []
        : await activePlayerHeroes(campaignId, {
              controlledBy: viewer.userId,
          });

    const heroIds = [...new Set([characterId, ...own.map((h) => h.id)])];

    const scope = viewer.isDM
        ? null
        : await readViewerScope(campaignId, heroIds);

    const summaries = scope?.allMaps ?? (await listWorldMaps(campaignId));

    const maps = await Promise.all(
        summaries
            .filter((m) => !scope || scope.allowed.has(m.id))
            .map(async (m) => {
                const [detail, layers] = await Promise.all([
                    readWorldMapDetail(m.id),
                    scope ? listLayerInputs(m.id) : [],
                ]);

                if (!detail) return null;

                const visible = scope
                    ? visibleMarkerIds({
                          map: detail.map,
                          markers: detail.markers,
                          layers,
                          reveals: scope.reveals,
                          viewer: { userId: viewer.userId, heroIds },
                      })
                    : null;

                const markers = detail.markers
                    .filter(
                        (k) =>
                            k.kind === 'point' &&
                            k.name.trim() &&
                            !isEmptyPlaceholder(k) &&
                            (!visible || visible.has(k.id))
                    )
                    .map(({ id, name, x, y }) => ({ id, name, x, y }));

                return markers.length
                    ? { id: m.id, name: m.name, markers }
                    : null;
            })
    );

    return { maps: maps.filter((m) => m !== null) };
}

export async function knownDestination(
    campaignId: string,
    characterId: string,
    viewer: { userId: string; isDM: boolean },
    markerId: string
) {
    const { maps } = await travelDestinationsFor(
        campaignId,
        characterId,
        viewer
    );

    for (const map of maps) {
        const marker = map.markers.find((m) => m.id === markerId);

        if (!marker) continue;

        const dest = await prisma.worldMap.findUnique({
            where: { id: map.id },
            select: { id: true, revealRadius: true, width: true, height: true },
        });

        return dest && { dest, marker };
    }

    return null;
}
