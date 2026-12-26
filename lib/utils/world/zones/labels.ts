import {
    WORLD_ZONE_LABEL_CONFLICT,
    WORLD_ZONE_LABEL_CONFLICT_COMPACT,
    WORLD_ZONE_LABEL_HIDE_ZOOM,
} from '@/lib/constants/campaign/world';
import { clamp } from '@/lib/utils/common/clamp';
import { polygonArea } from '@/lib/utils/world/geometry';
import type {
    MapPoint,
    Polygon,
    WorldMarker,
    ZoneLabelMode,
} from '@/types/campaign/world';

const MIN_SIZE = 11;

const MAX_SIZE = 22;

const SIZE_BASE = 10;

const SIZE_PER_EXTENT = 40;

/** On-screen font size in px: grows with the zone's apparent extent (area and zoom). */
export const zoneLabelSize = (polygon: Polygon, zoom: number) =>
    Math.round(
        clamp(SIZE_BASE + Math.sqrt(polygonArea(polygon)) * zoom * SIZE_PER_EXTENT, MIN_SIZE, MAX_SIZE)
    );

export interface ZoneLabelInput {
    zoom: number;
    known: boolean;
    fogless: boolean;
    clashes: boolean;
    overlaps: boolean;
    hovered: boolean;
    labelMode?: ZoneLabelMode | null;
}

/** `hidden`/`always` override everything; otherwise known or fogless zones always label; others hide when zoomed in, clashing or overlapping, unless hovered. */
export function zoneLabelVisible({
    zoom,
    known,
    fogless,
    clashes,
    overlaps,
    hovered,
    labelMode = 'auto',
}: ZoneLabelInput): boolean {
    if (labelMode === 'hidden') return false;

    if (labelMode === 'always') return true;

    if (hovered) return true;

    if (clashes || overlaps) return false;

    return known || fogless || zoom <= WORLD_ZONE_LABEL_HIDE_ZOOM;
}

const near = (points: readonly MapPoint[], to: MapPoint, distance: number) =>
    points.some((p) => Math.hypot(p.x - to.x, p.y - to.y) < distance);

/** Ids of the zones whose label is drawn. In compact mode the earlier label wins over a neighbour. */
export function shownZoneLabels(
    markers: readonly WorldMarker[],
    {
        zoom,
        compact,
        fogless,
        hoveredId,
        pins,
        spotOf,
    }: {
        zoom: number;
        compact: boolean;
        fogless: boolean;
        hoveredId?: string | null;
        /** Pins that push a label away. */
        pins: readonly MapPoint[];
        spotOf(m: WorldMarker): MapPoint;
    }
): ReadonlySet<string> {
    const shown = new Set<string>();

    const spots: MapPoint[] = [];

    for (const m of markers) {
        if (m.kind !== 'zone') continue;

        const spot = spotOf(m);

        const visible = zoneLabelVisible({
            zoom,
            known: m.alwaysVisible,
            fogless,
            clashes: near(pins, spot, WORLD_ZONE_LABEL_CONFLICT),
            overlaps:
                compact && near(spots, spot, WORLD_ZONE_LABEL_CONFLICT_COMPACT),
            hovered: hoveredId === m.id,
            labelMode: m.labelMode,
        });

        if (!visible) continue;

        shown.add(m.id);
        spots.push(spot);
    }

    return shown;
}
