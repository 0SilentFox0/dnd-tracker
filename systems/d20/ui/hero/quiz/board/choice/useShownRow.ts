import { useEffect, useRef, useState } from 'react';

// the pointer crosses other rows on its way to the text
const HOVER_MS = 120;

/** The row whose full text is open: it stays after the pointer leaves, so the text can be scrolled */
export function useShownRow() {
    const [shownId, setShownId] = useState<string | null>(null);

    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

    useEffect(() => () => clearTimeout(timer.current), []);

    return {
        shownId,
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
