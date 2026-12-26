import type { HudBlocksOf } from './types';

import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';

/** One screen's part of the stored layout */
export interface ScreenPart<Id extends string> {
    blocks?: HudBlocksOf<Id>;
    actions?: string[];
}

export interface ScreenDraft<Id extends string> {
    /** null = the standard screen, nothing about the blocks is stored */
    blocks: HudBlocksOf<Id> | null;
    actions: readonly string[];
}

/** Tiles the order does not name stay behind the ordered ones, as they were */
export function orderTiles<T extends { id: string }>(
    tiles: T[],
    order?: readonly string[]
): T[] {
    if (!order?.length) return tiles;

    const rank = ({ id }: T) => {
        const at = order.indexOf(id);

        return at < 0 ? order.length : at;
    };

    return [...tiles].sort((a, b) => rank(a) - rank(b));
}

export const orderedIds = (
    all: readonly string[],
    order?: readonly string[]
) =>
    orderTiles(
        all.map((id) => ({ id })),
        order
    ).map(({ id }) => id);

export const draftOfPart = <Id extends string>(
    part: ScreenPart<Id> | null | undefined,
    orderable: readonly string[]
): ScreenDraft<Id> => ({
    blocks: part?.blocks ?? null,
    actions: orderedIds(orderable, part?.actions),
});

/** null = «standard» */
export function partOfDraft<Id extends string>(
    { blocks, actions }: ScreenDraft<Id>,
    orderable: readonly string[]
): ScreenPart<Id> | null {
    const reordered = !jsonEqual(actions, orderable);

    if (!blocks && !reordered) return null;

    return {
        ...(blocks && { blocks }),
        ...(reordered && { actions: [...actions] }),
    };
}
