'use client';

import { useLayoutEffect, useRef, useState } from 'react';

/** A list page lower than this has no room for a second row of tabs */
const TWO_ROWS_FROM = 600;

export type SchoolTabsLayout = 'line' | 'rows' | 'compact';

/** `probeRef` holds all the tabs with their names, wrapping in the width of the row */
export function useSchoolTabsLayout() {
    const boxRef = useRef<HTMLDivElement | null>(null);

    const probeRef = useRef<HTMLDivElement | null>(null);

    const [layout, setLayout] = useState<SchoolTabsLayout>('line');

    useLayoutEffect(() => {
        const box = boxRef.current;

        const probe = probeRef.current;

        if (!box || !probe) return;

        // the page's height does not depend on the tabs, so this cannot loop
        const page = box.closest<HTMLElement>('.sb-list');

        const sync = () => {
            const rows = new Set(
                Array.from(probe.children, (tab) => (tab as HTMLElement).offsetTop)
            ).size;

            const high = (page?.clientHeight ?? 0) >= TWO_ROWS_FROM;

            if (rows <= 1) setLayout('line');
            else setLayout(rows === 2 && high ? 'rows' : 'compact');
        };

        sync();

        const observer = new ResizeObserver(sync);

        observer.observe(probe);

        if (page) observer.observe(page);

        return () => observer.disconnect();
    }, []);

    return { boxRef, probeRef, layout };
}
