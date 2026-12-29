import { type Rect, rectsOverlap, zoneRect } from './rect';
import { fitSpacing } from './spacing';
import type {
    HudBlocksOf,
    HudPlace,
    HudRegistry,
    HudSize,
    HudStyle,
    HudViewer,
    HudZone,
} from './types';
import { HUD_COLS, HUD_PADDING_PX, HUD_ROWS } from './zones';

import { clamp } from '@/lib/utils/common/clamp';

const GAP_PX = 4;

export interface HudPlacedBlock {
    zone: HudZone;
    cells: Rect;
    /** margins already taken off */
    px: Rect;
    pad?: number;
    style?: HudStyle;
    bare?: true;
}

export interface ResolvedHudOf<Id extends string> {
    placed: Partial<Record<Id, HudPlacedBlock>>;
    folded: Id[];
    /** 0..100 */
    openShare: number;
}

interface Item<Id extends string> {
    id: Id;
    saved: HudPlace;
    min: HudSize;
    want: HudSize;
    /** px the content needs */
    floor: HudSize;
}

interface Placed<Id extends string> {
    id: Id;
    zone: HudZone;
    cells: Rect;
}

function itemOf<Id extends string>(
    { blocks }: HudRegistry<Id>,
    id: Id,
    saved: HudPlace,
    cell: HudSize
): Item<Id> {
    const { min, max, px } = blocks[id];

    const upright = saved.h > saved.w;

    const own = upright && px.col ? px.col : px.row;

    const scale = (saved.s?.scale ?? 100) / 100;

    const { portrait } = blocks[id];

    // smaller portraits do not shrink the minimum
    const grown = Math.max(1, (saved.s?.avatar ?? 100) / 100);

    const grows = (side: 'w' | 'h') =>
        portrait === 'whole' || (portrait && side === (upright ? 'w' : 'h'));

    const floor = {
        w: own.w * scale * (grows('w') ? grown : 1),
        h: own.h * scale * (grows('h') ? grown : 1),
    };

    const least = {
        w: Math.max(min.w, Math.ceil((floor.w + GAP_PX) / cell.w)),
        h: Math.max(min.h, Math.ceil((floor.h + GAP_PX) / cell.h)),
    };

    return {
        id,
        saved,
        floor,
        min: least,
        want: {
            w: clamp(saved.w, least.w, Math.max(least.w, max.w)),
            h: clamp(saved.h, least.h, Math.max(least.h, max.h)),
        },
    };
}

// every placed block is on this viewer's screen
const isFree = <Id extends string>(
    placed: Placed<Id>[],
    id: Id,
    cells: Rect
) =>
    placed.every(
        (other) => other.id === id || !rectsOverlap(cells, other.cells)
    );

/** A required block moves to its next free zone instead of folding */
function seat<Id extends string>(
    registry: HudRegistry<Id>,
    { id, saved, min }: Item<Id>,
    placed: Placed<Id>[]
): Placed<Id> | null {
    if (min.w > HUD_COLS || min.h > HUD_ROWS) return null;

    const { zones, required } = registry.blocks[id];

    const tries = required
        ? [saved.z, ...zones.filter((z) => z !== saved.z)]
        : [saved.z];

    for (const zone of tries) {
        const cells = zoneRect({ z: zone, ...min });

        if (isFree(placed, id, cells)) return { id, zone, cells };
    }

    return null;
}

function grow<Id extends string>(
    item: Item<Id>,
    at: Placed<Id>,
    placed: Placed<Id>[]
): Rect {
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
export function resolveHud<Id extends string>(
    registry: HudRegistry<Id>,
    blocks: HudBlocksOf<Id>,
    viewer: HudViewer,
    box: HudSize
): ResolvedHudOf<Id> | null {
    const cell = {
        w: (box.w - 2 * HUD_PADDING_PX) / HUD_COLS,
        h: (box.h - 2 * HUD_PADDING_PX) / HUD_ROWS,
    };

    if (cell.w <= 0 || cell.h <= 0) return null;

    const items = registry.priority.flatMap((id) => {
        const spec = registry.blocks[id];

        const saved = blocks[id] ?? (spec.required ? spec.default : null);

        const audience = saved?.see ?? spec.audience;

        if (audience !== 'all' && audience !== viewer) return [];

        return saved ? [itemOf(registry, id, saved, cell)] : [];
    });

    const placed: Placed<Id>[] = [];

    const folded: Id[] = [];

    for (const item of items) {
        const seated = seat(registry, item, placed);

        if (seated) placed.push(seated);
        else if (registry.blocks[item.id].required) return null;
        else folded.push(item.id);
    }

    for (const at of placed) {
        const item = items.find((i) => i.id === at.id);

        if (item) at.cells = grow(item, at, placed);
    }

    const result: ResolvedHudOf<Id> = { placed: {}, folded, openShare: 100 };

    let covered = 0;

    for (const { id, zone, cells } of placed) {
        const item = items.find((i) => i.id === id);

        if (!item) continue;

        const { floor, saved } = item;

        covered += cells.w * cells.h;

        const { px, pad } = fitSpacing(
            {
                x: HUD_PADDING_PX + cells.x * cell.w + GAP_PX / 2,
                y: HUD_PADDING_PX + cells.y * cell.h + GAP_PX / 2,
                w: cells.w * cell.w - GAP_PX,
                h: cells.h * cell.h - GAP_PX,
            },
            floor,
            saved
        );

        result.placed[id] = {
            zone,
            cells,
            px,
            ...(pad > 0 && { pad }),
            ...(saved.s && { style: saved.s }),
            ...(registry.blocks[id].bare && { bare: true as const }),
        };
    }

    result.openShare = Math.round(
        100 - (covered * 100) / (HUD_COLS * HUD_ROWS)
    );

    return result;
}
