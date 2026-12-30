'use client';

import {
    type RefObject,
    useCallback,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';

import { type PageRange, paginate } from '@/lib/utils/common/book/paginate';

interface Measured {
    key: string;
    gap: number;
    heights: number[];
}

function measure(column: HTMLElement, key: string): Measured {
    return {
        key,
        gap: parseFloat(getComputedStyle(column).rowGap) || 0,
        heights: Array.from(
            column.children,
            (block) => block.getBoundingClientRect().height
        ),
    };
}

function isSame(a: Measured, b: Measured) {
    return (
        a.key === b.key &&
        a.gap === b.gap &&
        a.heights.length === b.heights.length &&
        a.heights.every((height, i) => height === b.heights[i])
    );
}

/**
 * Pages of whole blocks. `measureRef` goes on a hidden (not `display: none`) flex column as wide
 * as a page: one direct child per block, spacing by `gap` only, no margins.
 */
export function useBookPages(opts: {
    blocks: number;
    pageHeight: number;
    keepWithNext?: ReadonlySet<number>;
    resetKey: string;
}): {
    measureRef: RefObject<HTMLDivElement | null>;
    pages: PageRange[];
    pageOf: (block: number) => number;
} {
    const { blocks, pageHeight, keepWithNext, resetKey } = opts;

    const measureRef = useRef<HTMLDivElement | null>(null);

    const [measured, setMeasured] = useState<Measured | null>(null);

    const paged = pageHeight > 0;

    useLayoutEffect(() => {
        const column = measureRef.current;

        if (!column || !paged) return;

        const sync = () => {
            const next = measure(column, resetKey);

            setMeasured((prev) => (prev && isSame(prev, next) ? prev : next));
        };

        sync();

        const observer = new ResizeObserver(sync);

        observer.observe(column);

        return () => observer.disconnect();
    }, [blocks, paged, resetKey]);

    const pages = useMemo<PageRange[]>(() => {
        // heights of another section must never cut this one
        if (measured?.key !== resetKey || measured.heights.length !== blocks) {
            return blocks > 0 ? [{ from: 0, to: blocks }] : [];
        }

        return paginate(measured.heights, pageHeight, {
            gap: measured.gap,
            keepWithNext,
        });
    }, [measured, resetKey, blocks, pageHeight, keepWithNext]);

    const pageOf = useCallback(
        (block: number) =>
            Math.max(0, pages.filter((page) => page.from <= block).length - 1),
        [pages]
    );

    return { measureRef, pages, pageOf };
}
