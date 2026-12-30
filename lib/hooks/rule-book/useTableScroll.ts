'use client';

import { useCallback, useLayoutEffect, useRef, useState } from 'react';

const NONE = { hidden: false, start: 0, size: 1 };

/** How much of a wide table is seen and where: `start` and `size` are shares of its width */
export function useTableScroll() {
    const ref = useRef<HTMLDivElement | null>(null);

    const [seen, setSeen] = useState(NONE);

    const sync = useCallback(() => {
        const el = ref.current;

        if (!el) return;

        const { scrollLeft, scrollWidth, clientWidth } = el;

        const next =
            scrollWidth > clientWidth + 1
                ? {
                      hidden: true,
                      start: scrollLeft / scrollWidth,
                      size: clientWidth / scrollWidth,
                  }
                : NONE;

        setSeen((prev) =>
            prev.start === next.start && prev.size === next.size ? prev : next
        );
    }, []);

    useLayoutEffect(() => {
        const el = ref.current;

        if (!el) return;

        const observer = new ResizeObserver(sync);

        observer.observe(el);

        if (el.firstElementChild) observer.observe(el.firstElementChild);

        return () => observer.disconnect();
    }, [sync]);

    const scroll = (by: -1 | 1) => {
        const el = ref.current;

        el?.scrollBy({ left: by * el.clientWidth * 0.8, behavior: 'smooth' });
    };

    return {
        ref,
        seen: {
            ...seen,
            atStart: seen.start < 0.01,
            atEnd: seen.start + seen.size > 0.99,
        },
        actions: { sync, scroll },
    };
}
