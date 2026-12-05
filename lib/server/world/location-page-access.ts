import type {
    WorldMap as WorldMapRow,
    WorldMarker as WorldMarkerRow,
} from '@prisma/client';

import { prisma } from '@/lib/db';
import { listLayerInputs } from '@/lib/server/world/layer-store';
import {
    readWorldMapDetail,
    toWorldMap,
    toWorldMarker,
} from '@/lib/server/world/map-store';
import { activePlayerHeroes } from '@/lib/server/world/travel-store';
import { readViewerScope } from '@/lib/server/world/view-handlers';
import {
    isEmptyPlaceholder,
    visibleMarkerIds,
} from '@/lib/utils/world/player-view';
import type { WorldMarker } from '@/types/world';

export type LocationMarkerRow = WorldMarkerRow & {
    map: WorldMapRow;
    childMap: { id: string; name: string } | null;
};

export const readLocationMarkerRow = (markerId: string) =>
    prisma.worldMarker.findUnique({
        where: { id: markerId },
        include: {
            map: true,
            childMap: { select: { id: true, name: true } },
        },
    });

export interface PlayerLocationScope {
    visible: boolean;
    visibleIds: Set<string>;
    allowedMaps: Set<string>;
    /** Whole map for a zone, just the marker itself for a point. */
    mapMarkers: WorldMarker[];
}

/** Same fog / layer / alwaysVisible / known-map rules as `buildWorldView`, evaluated for the whole map. */
export async function playerLocationScope(
    campaignId: string,
    row: LocationMarkerRow,
    viewer: { userId: string; isDemo?: boolean }
): Promise<PlayerLocationScope> {
    const hidden: PlayerLocationScope = {
        visible: false,
        visibleIds: new Set(),
        allowedMaps: new Set(),
        mapMarkers: [],
    };

    if (row.map.campaignId !== campaignId) return hidden;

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

    const allowedMaps = new Set(scope.allowed);

    if (shownMapId) allowedMaps.add(shownMapId);

    if (!known) return { ...hidden, allowedMaps };

    const self = toWorldMarker(row);

    if (isEmptyPlaceholder(self)) return { ...hidden, allowedMaps };

    const [layers, detail] = await Promise.all([
        listLayerInputs(row.mapId),
        self.kind === 'zone' ? readWorldMapDetail(row.mapId) : null,
    ]);

    const mapMarkers = detail?.markers ?? [self];

    const visibleIds = visibleMarkerIds({
        map: toWorldMap(row.map),
        markers: mapMarkers,
        layers,
        reveals: scope.reveals,
        viewer: { userId: viewer.userId, heroIds },
    });

    return {
        visible: visibleIds.has(row.id),
        visibleIds,
        allowedMaps: viewer.isDemo
            ? new Set([...allowedMaps, ...(row.childMap ? [row.childMap.id] : [])])
            : allowedMaps,
        mapMarkers,
    };
}
