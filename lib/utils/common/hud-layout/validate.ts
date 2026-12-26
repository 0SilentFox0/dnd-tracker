import { overlapsOf } from './rect';
import type { HudBlocksOf, HudRegistry } from './types';

export interface LayoutIssue {
    path: string;
    code: 'zone' | 'size' | 'required' | 'overlap';
}

export function layoutIssues<Id extends string>(
    registry: HudRegistry<Id>,
    blocks: HudBlocksOf<Id>
): LayoutIssue[] {
    const issues: LayoutIssue[] = [];

    const add = (id: Id, code: LayoutIssue['code']) =>
        issues.push({ path: `blocks.${id}`, code });

    for (const id of Object.keys(blocks) as Id[]) {
        const place = blocks[id];

        const { zones, min, max, required } = registry.blocks[id];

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

    for (const [, lesser] of overlapsOf(registry, blocks))
        add(lesser, 'overlap');

    return issues;
}
