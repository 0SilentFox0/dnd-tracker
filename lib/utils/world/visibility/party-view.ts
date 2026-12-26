import { isEmptyPlaceholder, visibleMarkerIds } from './player-view';
import { viewToMapProps, type WorldViewMapProps } from './view-props';

import type { WorldMapDetail, WorldView } from '@/types/campaign/world';

/** Projector view of a DM map payload when no hero view is available: only what a player with no hero would see. */
export function sanitizeDmDetail(detail: WorldMapDetail): WorldViewMapProps {
    const open = visibleMarkerIds({
        map: detail.map,
        markers: detail.markers,
        layers: detail.layers ?? [],
        reveals: [],
        viewer: { userId: '', heroIds: [] },
    });

    const markers = detail.markers
        .filter((m) => open.has(m.id) && !isEmptyPlaceholder(m))
        .map((m) => ({ ...m, dmNote: null }));

    return {
        detail: { map: detail.map, markers },
        heroes: [],
        fog: detail.map.fogEnabled
            ? { shapes: [], radius: detail.map.revealRadius }
            : undefined,
    };
}

/** Union of per-hero player views = what the whole party has seen. */
export function mergePartyViews(views: WorldView[]): WorldViewMapProps {
    const [first] = views;

    const markers = new Map(
        views
            .flatMap((v) => v.markers)
            .map((m) => [m.id, { ...m, dmNote: null }])
    );

    const heroes = new Map(
        views.flatMap((v) => v.heroes).map((h) => [h.id, { ...h, own: false }])
    );

    return viewToMapProps({
        ...first,
        markers: [...markers.values()],
        heroes: [...heroes.values()],
        reveals: views.flatMap((v) => v.reveals),
        notes: [],
    });
}
