import {
    HUD_BLOCKS,
    HUD_COLS,
    HUD_PRIORITY,
    HUD_ROWS,
    HUD_ZONES,
} from '@/lib/constants/battle/hud';
import { clamp } from '@/lib/utils/common/clamp';
import type { HudBlockId, HudBlocks, HudPlace } from '@/types/battle/interface';

export interface Rect {
    x: number;
    y: number;
    w: number;
    h: number;
}

/** In cells; a centred block with an odd size sits on half cells */
export function zoneRect({ z, w, h }: HudPlace): Rect {
    const { x, y, ax, ay } = HUD_ZONES[z];

    const width = Math.min(w, HUD_COLS);

    const height = Math.min(h, HUD_ROWS);

    return {
        x: clamp(x - ax * width, 0, HUD_COLS - width),
        y: clamp(y - ay * height, 0, HUD_ROWS - height),
        w: width,
        h: height,
    };
}

export const rectsOverlap = (a: Rect, b: Rect) =>
    a.x < b.x + b.w &&
    b.x < a.x + a.w &&
    a.y < b.y + b.h &&
    b.y < a.y + a.h;

export function sharesScreen(a: HudBlockId, b: HudBlockId): boolean {
    const first = HUD_BLOCKS[a].audience;

    const second = HUD_BLOCKS[b].audience;

    return first === 'all' || second === 'all' || first === second;
}

/** Saved blocks sharing a screen with `id` that the place would cover */
export function blockersOf(
    blocks: HudBlocks,
    id: HudBlockId,
    place: HudPlace
): HudBlockId[] {
    const rect = zoneRect(place);

    return HUD_PRIORITY.filter((other) => {
        const at = blocks[other];

        return (
            other !== id &&
            !!at &&
            sharesScreen(id, other) &&
            rectsOverlap(rect, zoneRect(at))
        );
    });
}

export function overlapsOf(blocks: HudBlocks): [HudBlockId, HudBlockId][] {
    return HUD_PRIORITY.flatMap((id, i) => {
        const place = blocks[id];

        if (!place) return [];

        return blockersOf(blocks, id, place)
            .filter((other) => HUD_PRIORITY.indexOf(other) > i)
            .map((other): [HudBlockId, HudBlockId] => [id, other]);
    });
}
