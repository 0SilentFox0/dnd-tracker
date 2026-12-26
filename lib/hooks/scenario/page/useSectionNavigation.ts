'use client';

import { sectionNumber } from '@/lib/utils/scenario/numbering';
import {
    currentSectionId,
    scrollToSection,
} from '@/lib/utils/scenario/sections/section-scroll';

/** Prev / next section moves of the reading view. */
export function useSectionNavigation(
    ids: string[],
    active: string | null,
    { expand, sceneOrder }: { expand: (id: string) => void; sceneOrder: number | null }
) {
    const activeIndex = Math.max(ids.indexOf(active ?? ''), 0);

    const jumpTo = (id: string) => {
        expand(id);
        scrollToSection(id);
    };

    const goSection = (delta: number) => {
        const id =
            ids[Math.max(ids.indexOf(currentSectionId(ids) ?? ''), 0) + delta];

        if (id) jumpTo(id);
    };

    const nextIndex = activeIndex + 1;

    const hasNext = nextIndex < ids.length;

    return {
        activeIndex,
        jumpTo,
        goSection,
        section: {
            activeId: active,
            nextLabel: !hasNext
                ? undefined
                : sceneOrder
                  ? sectionNumber(sceneOrder, nextIndex)
                  : String(nextIndex + 1),
            onNext: hasNext ? () => goSection(1) : undefined,
        },
    };
}
