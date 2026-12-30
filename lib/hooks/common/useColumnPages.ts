'use client';

import { useLayoutEffect, useState } from 'react';

/** Must match `column-gap` of the flow */
const GAP = 40;

function scaleTallBlocks(flow: HTMLElement) {
    const keeps = [...flow.querySelectorAll<HTMLElement>('[data-keep]')];

    for (const el of keeps) el.style.zoom = '';

    // inside columns a tall block is already cut up and reports the page height
    flow.style.columns = 'auto';

    const heights = keeps.map((el) => el.getBoundingClientRect().height);

    flow.style.columns = '';

    const room = parseFloat(getComputedStyle(flow).height);

    keeps.forEach((el, i) => {
        if (room > 0 && heights[i] > room)
            el.style.zoom = String(room / heights[i]);
    });
}

/**
 * Pages of live content: the flow is one CSS column of fixed height, what does not fit goes to
 * further columns. Unlike measured copies this keeps a single instance of stateful controls.
 * `data-keep` blocks higher than a page are scaled down.
 */
export function useColumnPages(resetKey: string) {
    const [flow, setFlow] = useState<HTMLDivElement | null>(null);

    const [measured, setMeasured] = useState({ key: resetKey, count: 1 });

    const [stored, setStored] = useState({ key: resetKey, page: 0 });

    // lazy chunks, pictures and fonts change the content without a render here
    useLayoutEffect(() => {
        if (!flow) return;

        const measure = () => {
            if (!flow.clientWidth) return;

            scaleTallBlocks(flow);

            const count = Math.max(
                1,
                Math.round((flow.scrollWidth + GAP) / (flow.clientWidth + GAP))
            );

            setMeasured((prev) =>
                prev.key === resetKey && prev.count === count
                    ? prev
                    : { key: resetKey, count }
            );
        };

        measure();

        const resize = new ResizeObserver(measure);

        const mutation = new MutationObserver(measure);

        resize.observe(flow);
        mutation.observe(flow, {
            childList: true,
            subtree: true,
            characterData: true,
        });
        flow.addEventListener('load', measure, true);
        void document.fonts?.ready.then(measure);

        return () => {
            resize.disconnect();
            mutation.disconnect();
            flow.removeEventListener('load', measure, true);
        };
    }, [flow, resetKey]);

    const pages = measured.key === resetKey ? measured.count : 1;

    const page = Math.min(stored.key === resetKey ? stored.page : 0, pages - 1);

    const setPage = (next: number) => setStored({ key: resetKey, page: next });

    /** Focus may land on a control of another page */
    const reveal = (target: Element) => {
        if (!flow?.clientWidth || !flow.contains(target)) return;

        const left =
            target.getBoundingClientRect().left -
            flow.getBoundingClientRect().left;

        setPage(Math.max(0, Math.floor((left + 1) / (flow.clientWidth + GAP))));
    };

    return { setFlow, page, pages, setPage, reveal };
}
