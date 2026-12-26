import { type Rect, rectsOverlap, sharesScreen, zoneRect } from './rect';

import {
    HUD_BLOCKS,
    HUD_COLS,
    HUD_PRIORITY,
    HUD_ROWS,
} from '@/lib/constants/battle/hud';
import { clamp } from '@/lib/utils/common/clamp';
import type {
    HudBlockId,
    HudBlocks,
    HudPlace,
    HudSize,
    HudViewer,
    HudZone,
} from '@/types/battle/interface';

export const HUD_PADDING_PX = 12;

const GAP_PX = 4;

export interface ResolvedHud {
    placed: Partial<
        Record<HudBlockId, { zone: HudZone; cells: Rect; px: Rect }>
    >;
    folded: HudBlockId[];
    /** 0..100 */
    openShare: number;
}

interface Item {
    id: HudBlockId;
    saved: HudPlace;
    min: HudSize;
    want: HudSize;
}

interface Placed {
    id: HudBlockId;
    zone: HudZone;
    cells: Rect;
}

function itemOf(id: HudBlockId, saved: HudPlace, cell: HudSize): Item {
    const { min, max, px } = HUD_BLOCKS[id];

    const floor = saved.h > saved.w && px.col ? px.col : px.row;

    const least = {
        w: Math.max(min.w, Math.ceil((floor.w + GAP_PX) / cell.w)),
        h: Math.max(min.h, Math.ceil((floor.h + GAP_PX) / cell.h)),
    };

    return {
        id,
        saved,
        min: least,
        want: {
            w: clamp(saved.w, least.w, Math.max(least.w, max.w)),
            h: clamp(saved.h, least.h, Math.max(least.h, max.h)),
        },
    };
}

const isFree = (placed: Placed[], id: HudBlockId, cells: Rect) =>
    placed.every(
        (other) =>
            other.id === id ||
            !sharesScreen(id, other.id) ||
            !rectsOverlap(cells, other.cells)
    );

/** A required block moves to its next free zone instead of folding */
function seat({ id, saved, min }: Item, placed: Placed[]): Placed | null {
    if (min.w > HUD_COLS || min.h > HUD_ROWS) return null;

    const { zones, required } = HUD_BLOCKS[id];

    const tries = required
        ? [saved.z, ...zones.filter((z) => z !== saved.z)]
        : [saved.z];

    for (const zone of tries) {
        const cells = zoneRect({ z: zone, ...min });

        if (isFree(placed, id, cells)) return { id, zone, cells };
    }

    return null;
}

function grow(item: Item, at: Placed, placed: Placed[]): Rect {
    let best = at.cells;

    for (let w = Math.min(item.want.w, HUD_COLS); w >= item.min.w; w -= 1)
        for (let h = Math.min(item.want.h, HUD_ROWS); h >= item.min.h; h -= 1) {
            if (w * h <= best.w * best.h) break;

            const cells = zoneRect({ z: at.zone, w, h });

            if (isFree(placed, item.id, cells)) {
                best = cells;
                break;
            }
        }

    return best;
}

/** null = the screen without a layout (even the required blocks do not fit) */
export function resolveHud(
    blocks: HudBlocks,
    viewer: HudViewer,
    box: HudSize
): ResolvedHud | null {
    const cell = {
        w: (box.w - 2 * HUD_PADDING_PX) / HUD_COLS,
        h: (box.h - 2 * HUD_PADDING_PX) / HUD_ROWS,
    };

    if (cell.w <= 0 || cell.h <= 0) return null;

    const items = HUD_PRIORITY.flatMap((id) => {
        const spec = HUD_BLOCKS[id];

        if (spec.audience !== 'all' && spec.audience !== viewer) return [];

        const saved = blocks[id] ?? (spec.required ? spec.default : null);

        return saved ? [itemOf(id, saved, cell)] : [];
    });

    const placed: Placed[] = [];

    const folded: HudBlockId[] = [];

    for (const item of items) {
        const seated = seat(item, placed);

        if (seated) placed.push(seated);
        else if (HUD_BLOCKS[item.id].required) return null;
        else folded.push(item.id);
    }

    for (const at of placed) {
        const item = items.find((i) => i.id === at.id);

        if (item) at.cells = grow(item, at, placed);
    }

    const result: ResolvedHud = { placed: {}, folded, openShare: 100 };

    let covered = 0;

    for (const { id, zone, cells } of placed) {
        covered += cells.w * cells.h;
        result.placed[id] = {
            zone,
            cells,
            px: {
                x: HUD_PADDING_PX + cells.x * cell.w + GAP_PX / 2,
                y: HUD_PADDING_PX + cells.y * cell.h + GAP_PX / 2,
                w: cells.w * cell.w - GAP_PX,
                h: cells.h * cell.h - GAP_PX,
            },
        };
    }

    result.openShare = Math.round(
        100 - (covered * 100) / (HUD_COLS * HUD_ROWS)
    );

    return result;
}
