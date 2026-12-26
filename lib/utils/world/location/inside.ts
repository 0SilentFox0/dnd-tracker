import { LOCATION_INSIDE_MAX } from '@/lib/constants/campaign/world';
import { markerAnchor, pointInPolygon } from '@/lib/utils/world/geometry';
import { isEmptyPlaceholder } from '@/lib/utils/world/visibility/player-view';
import type { WorldMarker } from '@/types/campaign/world';
import type { LocationCollected } from '@/types/campaign/world-location';

export interface InsideInput {
    marker: WorldMarker;
    /** Empty for point markers. */
    mapMarkers: WorldMarker[];
    childMap: { id: string; name: string } | null;
    quests: { id: string; title: string; status: string; visible: boolean }[];
    /** Null for players. */
    enemies:
        | {
              id: string;
              name: string;
              icon: string | null;
              mapId: string;
              x: number;
              y: number;
          }[]
        | null;
    /** Null for players. */
    scenes: LocationCollected['scenes'] | null;
    viewer:
        | { isDM: true }
        | { isDM: false; visibleIds: Set<string>; allowedMaps: Set<string> };
}

const questStatus = (s: string) =>
    s === 'completed' || s === 'failed' ? s : 'active';

export function collectInside(input: InsideInput): LocationCollected {
    const { marker, viewer } = input;

    const polygon = marker.kind === 'zone' ? marker.polygon : null;

    const markers = polygon
        ? input.mapMarkers
              .filter(
                  (m) =>
                      m.id !== marker.id &&
                      !isEmptyPlaceholder(m) &&
                      (viewer.isDM || viewer.visibleIds.has(m.id)) &&
                      pointInPolygon(markerAnchor(m), polygon)
              )
              .sort(
                  (a, b) =>
                      a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)
              )
              .slice(0, LOCATION_INSIDE_MAX)
              .map((m) => ({
                  id: m.id,
                  name: m.name,
                  icon: m.icon,
                  kind: m.kind,
              }))
        : [];

    const collected: LocationCollected = {
        childMap:
            input.childMap &&
            (viewer.isDM || viewer.allowedMaps.has(input.childMap.id))
                ? { id: input.childMap.id, name: input.childMap.name }
                : null,
        markers,
        quests: input.quests
            .filter((q) => viewer.isDM || q.visible)
            .slice(0, LOCATION_INSIDE_MAX)
            .map((q) => ({
                id: q.id,
                title: q.title,
                status: questStatus(q.status),
            })),
    };

    if (!viewer.isDM) return collected;

    collected.enemies = (input.enemies ?? [])
        .filter(
            (e) =>
                (!!input.childMap && e.mapId === input.childMap.id) ||
                (!!polygon &&
                    e.mapId === marker.mapId &&
                    pointInPolygon({ x: e.x, y: e.y }, polygon))
        )
        .slice(0, LOCATION_INSIDE_MAX)
        .map((e) => ({ id: e.id, name: e.name, icon: e.icon }));

    collected.scenes = input.scenes ?? [];

    return collected;
}
