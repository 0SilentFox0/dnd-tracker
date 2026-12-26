import { groupIndex } from '@/lib/utils/scenario/index-groups';
import type { ScenarioPageSummary } from '@/types/campaign/scenario';

export const sectionNumber = (sceneOrder: number, sectionIndex: number) =>
    `${sceneOrder}.${sectionIndex + 1}`;

/** 1-based scene order, or null for heroes, notes and unknown pages. */
export function sceneOrderOf(
    pages: ScenarioPageSummary[],
    pageId: string
): number | null {
    const { arcs } = groupIndex(pages);

    for (const arc of arcs) {
        const hit = arc.pages.find((p) => p.id === pageId);

        if (hit) return hit.number;
    }

    return null;
}
