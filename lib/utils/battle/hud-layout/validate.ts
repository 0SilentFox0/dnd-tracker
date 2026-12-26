import { overlapsOf } from './rect';

import { HUD_BLOCKS } from '@/lib/constants/battle/hud';
import type { HudBlockId, HudBlocks } from '@/types/battle/interface';

export interface LayoutIssue {
    path: string;
    code: 'zone' | 'size' | 'required' | 'overlap';
}

export function layoutIssues(blocks: HudBlocks): LayoutIssue[] {
    const issues: LayoutIssue[] = [];

    const add = (id: HudBlockId, code: LayoutIssue['code']) =>
        issues.push({ path: `blocks.${id}`, code });

    for (const id of Object.keys(blocks) as HudBlockId[]) {
        const place = blocks[id];

        const { zones, min, max, required } = HUD_BLOCKS[id];

        if (!place) {
            if (required) add(id, 'required');

            continue;
        }

        if (!zones.includes(place.z)) add(id, 'zone');

        if (
            place.w < min.w ||
            place.w > max.w ||
            place.h < min.h ||
            place.h > max.h
        )
            add(id, 'size');
    }

    for (const [, lesser] of overlapsOf(blocks)) add(lesser, 'overlap');

    return issues;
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
