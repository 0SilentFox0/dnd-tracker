import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { isPhone } from './useOpenCategory';

// the pointer crosses other rows on its way to the text
const HOVER_MS = 120;

const ROW_GAP = 8;

/** The row whose full text is open: it stays after the pointer leaves, so the text can be scrolled */
export function useShownRow() {
    const [shownId, setShownId] = useState<string | null>(null);

    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

    const readerRef = useRef<HTMLElement>(null);

    useEffect(() => () => clearTimeout(timer.current), []);

    // on a phone the text sticks over the lower half of the list
    useLayoutEffect(() => {
        const reader = readerRef.current;

        const row = reader?.parentElement?.querySelector(
            '.quiz-pick[data-shown]'
        );

        if (!shownId || !reader || !row || !isPhone()) return;

        const covered =
            row.getBoundingClientRect().bottom +
            ROW_GAP -
            reader.getBoundingClientRect().top;

        if (covered > 0) window.scrollBy(0, covered);
    }, [shownId]);

    return {
        shownId,
        readerRef,
        show: (id: string) => {
            clearTimeout(timer.current);
            setShownId(id);
        },
        hover: (id: string | null) => {
            clearTimeout(timer.current);

            if (id) timer.current = setTimeout(() => setShownId(id), HOVER_MS);
        },
    };
}
