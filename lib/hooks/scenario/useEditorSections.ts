'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { useActiveSection } from './useActiveSection';

import { clamp } from '@/lib/utils/common/clamp';
import {
    scrollToSection,
    sectionTitleInput,
} from '@/lib/utils/scenario/section-scroll';
import {
    addSection,
    moveSectionTo,
} from '@/lib/utils/scenario/structure';
import type { ScenarioContent } from '@/types/scenario';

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

    return {
        activeId,
        pick,
        add: (title: string) => {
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
        move: (id: string, index: number) =>
            setContent((c) => moveSectionTo(c, id, index)),
    };
}
