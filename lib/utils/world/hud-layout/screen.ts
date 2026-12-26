import { worldHud } from '.';

import type { HudSize, HudViewer, Rect } from '@/lib/utils/common/hud-layout';
import type {
    WorldBlockId,
    WorldBlocks,
} from '@/types/campaign/world-interface';

/** What the screen has open right now */
export interface WorldOpen {
    lists: boolean;
    work: 'details' | 'travel' | null;
    filters: boolean;
}

export interface WorldGrid {
    placed: NonNullable<ReturnType<typeof worldHud.resolveHud>>['placed'];
    /** folded blocks and the switched-off panels, only those with content */
    listed: WorldBlockId[];
    /** opened by the screen with no place for it; travel never, it would cover the map */
    demand: 'places' | 'work' | null;
    /** px kept free below for the floating call */
    lift: number;
    overlay: Rect;
}

// what stays reachable from the menu when switched off
const OFF_PANELS: readonly WorldBlockId[] = ['places', 'work'];

export function worldGridFor(
    blocks: WorldBlocks,
    viewer: HudViewer,
    box: HudSize,
    open: WorldOpen
): WorldGrid | null {
    const hud = worldHud.resolveHud(blocks, viewer, box);

    if (!hud) return null;

    const off = OFF_PANELS.filter((id) => !blocks[id]);

    const listed = [...hud.folded, ...off].filter(
        (id) =>
            id !== 'call' &&
            (id !== 'work' || !!open.work) &&
            (id !== 'filters' || open.filters)
    );

    const demand =
        open.work === 'details' && !hud.placed.work
            ? 'work'
            : open.lists && !hud.placed.places
              ? 'places'
              : null;

    const w = Math.min(464, box.w - 24);

    const h = Math.min(560, box.h - 120);

    return {
        placed: hud.placed,
        listed,
        demand,
        lift: 0,
        overlay: { x: (box.w - w) / 2, y: (box.h - h) / 2, w, h },
    };
}
