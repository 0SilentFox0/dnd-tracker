'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { clamp } from '@/lib/utils/common/clamp';
import type { Slide } from '@/types/media/show';

/** The selected slide; when it disappears, the slide that took its place. */
export function useSlideChoice(slides: Slide[], revision: number) {
    const [chosen, setChosen] = useState<string | null>(null);

    const seen = useRef({
        ids: new Set(slides.map((s) => s.id)),
        revision,
    });

    // New ids without a revision bump are local additions; a remote reset or save must not steal the selection.
    useEffect(() => {
        const prev = seen.current;

        if (prev.revision === revision) {
            const added = slides.filter((s) => !prev.ids.has(s.id));

            if (added.length) setChosen(added[added.length - 1].id);
        }

        seen.current = { ids: new Set(slides.map((s) => s.id)), revision };
    }, [slides, revision]);

    const [lastIndex, setLastIndex] = useState(0);

    const found = slides.findIndex((s) => s.id === chosen);

    const index =
        found !== -1
            ? found
            : slides.length
              ? clamp(lastIndex, 0, slides.length - 1)
              : -1;

    if (found !== -1 && found !== lastIndex) setLastIndex(found);

    const choose = useCallback((id: string | null, at?: number) => {
        setChosen(id);

        if (at !== undefined) setLastIndex(at);
    }, []);

    return { selected: index === -1 ? null : slides[index], index, choose };
}
