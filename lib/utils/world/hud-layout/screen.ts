import { worldHud } from '.';

import type { HudSize, HudViewer, Rect } from '@/lib/utils/common/hud-layout';
import type {
    WorldBlockId,
    WorldBlockKey,
    WorldBlocks,
} from '@/types/campaign/world-interface';

/** What the screen has open right now */
export interface WorldOpen {
    lists: boolean;
    /** the «where to next» block has something to show */
    places: boolean;
    work: 'details' | 'travel' | null;
    filters: boolean;
}

export interface WorldGrid {
    placed: NonNullable<ReturnType<typeof worldHud.resolveHud>>['placed'];
    /** folded blocks and the switched-off panels, only those with content */
    listed: WorldBlockKey[];
    /** opened by the screen with no place for it; travel never, it would cover the map */
    demand: 'places' | 'work' | null;
    /** px kept free below for the floating call */
    lift: number;
    overlay: Rect;
}

// what stays reachable from the menu when switched off
const OFF_PANELS: readonly WorldBlockId[] = ['places', 'work'];

/**
 * The call is decided on the full height, so the grid never flips back and forth:
 * with no place for its block it floats and the grid stops above it.
 */
export function resolveWorldHud(
    blocks: WorldBlocks,
    viewer: HudViewer,
    box: HudSize,
    dockH: number
) {
    const full = worldHud.resolveHud(blocks, viewer, box);

    if (full?.placed.call || (!dockH && full)) return { hud: full, lift: 0 };

    const lifted = { ...box, h: box.h - dockH };

    return {
        hud: worldHud.resolveHud({ ...blocks, call: null }, viewer, lifted),
        lift: dockH,
    };
}

export function worldGridFor(
    blocks: WorldBlocks,
    viewer: HudViewer,
    box: HudSize,
    open: WorldOpen,
    /** height of the floating call */
    dockH = 0
): WorldGrid | null {
    const { hud, lift } = resolveWorldHud(blocks, viewer, box, dockH);

    if (!hud) return null;

    const off = OFF_PANELS.filter((id) => !blocks[id]);

    const listed = [...hud.folded, ...off].filter(
        (id) =>
            id !== 'call' &&
            (id !== 'places' || open.places) &&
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

    const h = Math.min(560, box.h - lift - 120);

    return {
        placed: hud.placed,
        listed,
        demand,
        lift,
        overlay: { x: (box.w - w) / 2, y: (box.h - lift - h) / 2, w, h },
    };
}
