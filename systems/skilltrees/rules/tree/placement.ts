import { normalizeTree } from './normalize';
import type { ProgressionNode } from './types';

export interface SkillPlacement {
    group: number;
    label: string;
    params?: { tier: string };
}

export const PLACEMENT_UNPLACED: SkillPlacement = {
    group: 6,
    label: 'skills.print.placement.unplaced',
};

const CIRCLE_PLACEMENT = {
    outer: { group: 1, label: 'skills.print.placement.outer' },
    middle: { group: 2, label: 'skills.print.placement.middle' },
    inner: { group: 3, label: 'skills.print.placement.inner' },
} as const;

function placementOf(node: ProgressionNode): SkillPlacement {
    switch (node.kind) {
        case 'branchLevel':
            return {
                group: 0,
                label: 'skills.print.placement.branchLevel',
                params: { tier: node.level },
            };
        case 'slot':
            return { ...CIRCLE_PLACEMENT[node.circle] };
        case 'racial':
            return {
                group: 4,
                label: 'skills.print.placement.racial',
                params: { tier: node.level },
            };
        case 'ultimate':
            return { group: 5, label: 'skills.print.placement.ultimate' };
    }
}

export function skillPlacements(
    rows: Array<{ id: string; skills: unknown }>
): Map<string, SkillPlacement> {
    const out = new Map<string, SkillPlacement>();

    for (const row of rows) {
        for (const node of normalizeTree(row).nodes.values()) {
            if (node.skillId && !out.has(node.skillId))
                out.set(node.skillId, placementOf(node));
        }
    }

    return out;
}
