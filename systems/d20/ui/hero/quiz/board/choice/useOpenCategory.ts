import { useLayoutEffect, useRef, useState } from 'react';

const PHONE = '(max-width: 767.98px)';

/** The open category of the board; on a phone the panel is below the list, so it scrolls into view */
export function useOpenCategory() {
    const [opened, setOpened] = useState<{
        key: string;
        focus: boolean;
    } | null>(null);

    const boardRef = useRef<HTMLDivElement>(null);

    const panelRef = useRef<HTMLElement>(null);

    useLayoutEffect(() => {
        if (!opened) return;

        // the button that opened it is gone with the previous category
        if (opened.focus)
            boardRef.current
                ?.querySelector<HTMLElement>('.quiz-cat[aria-current="true"]')
                ?.focus({ preventScroll: true });

        if (window.matchMedia(PHONE).matches)
            panelRef.current?.scrollIntoView({ block: 'start' });
    }, [opened]);

    return {
        activeKey: opened?.key,
        open: (key: string) => setOpened({ key, focus: false }),
        openFocused: (key: string) => setOpened({ key, focus: true }),
        boardRef,
        panelRef,
    };
}
