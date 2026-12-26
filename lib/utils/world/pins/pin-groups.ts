import { markerAnchor } from '@/lib/utils/world/geometry';
import {
    clusterByPixel,
    type PixelCluster,
} from '@/lib/utils/world/pins/cluster';
import { byPinRank } from '@/lib/utils/world/pins/pin-tier';
import type { WorldMarker } from '@/types/campaign/world';

export interface PinGroups {
    /** Groups of two pins and more, by the id of the pin that stands for the group. */
    clusters: ReadonlyMap<string, PixelCluster<WorldMarker>>;
    /** Every pin of those groups. */
    clustered: ReadonlySet<string>;
}

/** `box` is the map size in px at zoom 1; without it nothing is grouped. */
export function groupPins(
    pins: readonly WorldMarker[],
    {
        zoom,
        box,
        threshold,
    }: {
        zoom: number;
        box: { width: number; height: number } | null;
        threshold: number;
    }
): PinGroups {
    const clusters = new Map<string, PixelCluster<WorldMarker>>();

    const clustered = new Set<string>();

    if (!box) return { clusters, clustered };

    const groups = clusterByPixel<WorldMarker>([...pins].sort(byPinRank), {
        key: (m) => m.id,
        point: markerAnchor,
        px: (m) => {
            const a = markerAnchor(m);

            return { x: a.x * box.width * zoom, y: a.y * box.height * zoom };
        },
        threshold,
    });

    for (const g of groups) {
        if (g.items.length < 2) continue;

        clusters.set(g.key, g);

        for (const m of g.items) clustered.add(m.id);
    }

    return { clusters, clustered };
}
