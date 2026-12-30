import type { HudPlacedBlock } from './resolve';
import type { HudBlocksOf, HudKey, HudSize } from './types';

import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';

/** The content px a portrait of the chosen size takes, given the px the content has now */
export type PortraitNeed = (px: HudSize) => Partial<HudSize>;

/** As `HudSlot` hands it to the content */
const contentPx = ({ px, pad = 0, style }: HudPlacedBlock): HudSize => {
    const scale = (style?.scale ?? 100) / 100;

    return { w: (px.w - 2 * pad) / scale, h: (px.h - 2 * pad) / scale };
};

const shortSides = (placed: HudPlacedBlock, need: PortraitNeed) => {
    const has = contentPx(placed);

    const want = need(has);

    return (['h', 'w'] as const).filter((side) => has[side] < (want[side] ?? 0));
};

/** The side that holds the portrait back; null = it is drawn as chosen */
export const portraitShortSide = (
    placed: HudPlacedBlock,
    need: PortraitNeed
): keyof HudSize | null => shortSides(placed, need)[0] ?? null;

/** Grows the block cell by cell until the portrait fits, a maximum or a neighbour stops it */
export function growForPortrait<Id extends string>(
    hud: {
        resolve(blocks: HudBlocksOf<Id>): HudPlacedBlock | undefined;
        resize(blocks: HudBlocksOf<Id>, size: HudSize): HudBlocksOf<Id>;
    },
    blocks: HudBlocksOf<Id>,
    id: HudKey<Id>,
    need: PortraitNeed
): HudBlocksOf<Id> {
    const placed = hud.resolve(blocks);

    const at = blocks[id];

    if (!placed || !at) return blocks;

    // the drawn size is stored too, so that a smaller portrait does not shrink it back
    const kept = {
        w: Math.max(at.w, placed.cells.w),
        h: Math.max(at.h, placed.cells.h),
    };

    const tries = [
        ...shortSides(placed, need).map((side) => ({
            ...kept,
            [side]: Math.max(kept[side], placed.cells[side] + 1),
        })),
        kept,
    ];

    for (const size of tries) {
        const next = hud.resize(blocks, size);

        if (!jsonEqual(next, blocks))
            return growForPortrait(hud, next, id, need);
    }

    return blocks;
}
