'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { useActiveSection } from './useActiveSection';

import { clamp } from '@/lib/utils/common/clamp';
import { sectionIcon } from '@/lib/utils/scenario/sections/section-icon';
import {
    scrollToSection,
    sectionTitleInput,
} from '@/lib/utils/scenario/sections/section-scroll';
import {
    addSection,
    moveSectionTo,
} from '@/lib/utils/scenario/structure';
import type {
    ScenarioContent,
    ScenarioSection,
    SectionIconKey,
} from '@/types/campaign/scenario';

export type OutlineItem = { id: string; title: string; icon: SectionIconKey };

/** What the section list shows; the same array until one of these values changes. */
function useSectionOutline(sections: ScenarioSection[]): OutlineItem[] {
    const next = sections.map((s) => ({
        id: s.id,
        title: s.title,
        icon: sectionIcon(s),
    }));

    const [outline, setOutline] = useState(next);

    const same =
        outline.length === next.length &&
        outline.every(
            (o, i) =>
                o.id === next[i].id &&
                o.title === next[i].title &&
                o.icon === next[i].icon
        );

    if (!same) setOutline(next);

    return same ? outline : next;
}

type Picked = { id: string | null; index: number };

/** The section being worked on: the latest of an explicit pick and a scroll into another section. */
export function useInspectedSection(ids: string[], spied: string | null) {
    const [picked, setPicked] = useState<Picked>({ id: null, index: -1 });

    const [seen, setSeen] = useState<string | null>(null);

    if (spied !== seen) {
        setSeen(spied);

        if (spied) setPicked({ id: spied, index: ids.indexOf(spied) });
    } else if (picked.id) {
        const at = ids.indexOf(picked.id);

        if (at >= 0) {
            if (at !== picked.index) setPicked({ id: picked.id, index: at });
        } else {
            // removed: the section that took its place, else the last one
            const index = clamp(picked.index, 0, ids.length - 1);

            setPicked({ id: ids[index] ?? null, index });
        }
    }

    const pick = useCallback(
        (id: string) => setPicked((p) => (p.id === id ? p : { id, index: -1 })),
        []
    );

    return { id: picked.id, pick };
}

export function useEditorSections(draft: {
    content: ScenarioContent;
    setContent: (fn: (c: ScenarioContent) => ScenarioContent) => void;
}) {
    const { content, setContent } = draft;

    const ids = content.sections.map((s) => s.id);

    const { id: activeId, pick } = useInspectedSection(
        ids,
        useActiveSection(ids)
    );

    const outline = useSectionOutline(content.sections);

    const added = useRef<string | null>(null);

    // focuses a new section's title once; later edits must not steal focus back
    useEffect(() => {
        if (!added.current) return;

        const input = sectionTitleInput(added.current);

        if (!input) return;

        input.focus({ preventScroll: true });
        input.select();
        scrollToSection(added.current);
        added.current = null;
    }, [content.sections]);

    const add = useCallback(
        (title: string) => {
            let id: string | undefined;

            setContent((c) => {
                const next = addSection(c, title);

                id = next.sections.at(-1)?.id;

                return next;
            });

            if (!id) return;

            added.current = id;
            pick(id);

            return id;
        },
        [setContent, pick]
    );

    const move = useCallback(
        (id: string, index: number) =>
            setContent((c) => moveSectionTo(c, id, index)),
        [setContent]
    );

    return {
        activeId,
        outline,
        pick,
        add,
        move,
    };
}
