import { type RefObject, useEffect, useRef } from 'react';

const PAD = 24;

/** Scrolls an overflowing tab list sideways until the active tab is seen whole. */
export function useActiveTabInView(
    value: string
): RefObject<HTMLDivElement | null> {
    const list = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const el = list.current;

        const active = el?.querySelector<HTMLElement>('[data-state="active"]');

        if (!el || !active || el.scrollWidth <= el.clientWidth) return;

        const over =
            active.offsetLeft +
            active.offsetWidth +
            PAD -
            (el.scrollLeft + el.clientWidth);

        const under = el.scrollLeft - (active.offsetLeft - PAD);

        if (over > 0) el.scrollLeft += over;
        else if (under > 0) el.scrollLeft -= under;
    }, [value]);

    return list;
}
