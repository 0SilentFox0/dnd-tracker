'use client';

import { useMemo } from 'react';

import {
    useActiveSection,
    useScenarioPages,
    useSceneNeighbours,
    useSectionCollapse,
    useSectionNavigation,
    useSectionProgress,
} from '@/lib/hooks/scenario';
import { sceneOrderOf } from '@/lib/utils/scenario/numbering';
import type { ScenarioPage } from '@/types/campaign/scenario';

/** Where the reader is in the story and on the page, and the moves from there. */
export function useSceneReading(
    campaignId: string,
    page: ScenarioPage,
    editing: boolean
) {
    const progress = useSectionProgress(campaignId, page.id);

    const collapse = useSectionCollapse();

    const neighbours = useSceneNeighbours(campaignId, page.id);

    const pages = useScenarioPages(campaignId);

    const sceneOrder = pages.data ? sceneOrderOf(pages.data, page.id) : null;

    const sectionIds = useMemo(
        () => page.content.sections.map((s) => s.id),
        [page.content.sections]
    );

    // while editing, the spy is the editor's: it follows the draft sections
    const activeSection = useActiveSection(editing ? [] : sectionIds);

    const navigation = useSectionNavigation(sectionIds, activeSection, {
        expand: collapse.expand,
        sceneOrder,
    });

    return {
        progress,
        collapse,
        neighbours,
        sceneOrder,
        sectionIds,
        activeSection,
        ...navigation,
    };
}

export type SceneReading = ReturnType<typeof useSceneReading>;
