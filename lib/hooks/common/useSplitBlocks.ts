'use client';

import {
    type RefObject,
    useCallback,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';

import { type Piece, splitByPrefix } from '@/lib/utils/common/book/split';

export interface SplitBlock {
    /** Parts the block may be divided into */
    atoms: number;
    keepWithNext?: boolean;
    /** Height to spare on a continuation, for parts that do not add up exactly (text) */
    slack?: number;
}

interface Measured {
    key: string;
    gap: number;
    heights: number[];
    /** Block index to its prefix heights */
    prefixes: Record<number, number[]>;
}

const heightOf = (el: Element) => el.getBoundingClientRect().height;

/** Room on the page for a block that follows its headings */
function roomFor(
    blocks: readonly SplitBlock[],
    measured: Measured,
    index: number,
    page: number
) {
    let room = page;

    for (let i = index - 1; i >= 0 && blocks[i].keepWithNext; i--)
        room -= measured.heights[i] + measured.gap;

    return room;
}

/**
 * Divides the blocks higher than a page. `columnRef` holds every block whole; `probeRef` holds,
 * for each of `probes`, the block with its first 0..atoms parts (`data-probe` = block index).
 */
export function useSplitBlocks(opts: {
    blocks: readonly SplitBlock[];
    pageHeight: number;
    resetKey: string;
}): {
    columnRef: RefObject<HTMLDivElement | null>;
    probeRef: RefObject<HTMLDivElement | null>;
    probes: number[];
    pieces: Piece[];
} {
    const { blocks, pageHeight, resetKey } = opts;

    const columnRef = useRef<HTMLDivElement | null>(null);

    const probeRef = useRef<HTMLDivElement | null>(null);

    const [measured, setMeasured] = useState<Measured | null>(null);

    const sync = useCallback(() => {
        const column = columnRef.current;

        if (!column || pageHeight <= 0) return;

        const prefixes: Record<number, number[]> = {};

        for (const el of Array.from(probeRef.current?.children ?? [])) {
            const block = Number(el.getAttribute('data-probe'));

            (prefixes[block] ??= []).push(heightOf(el));
        }

        const next: Measured = {
            key: resetKey,
            gap: parseFloat(getComputedStyle(column).rowGap) || 0,
            heights: Array.from(column.children, heightOf),
            prefixes,
        };

        setMeasured((prev) =>
            JSON.stringify(prev) === JSON.stringify(next) ? prev : next
        );
    }, [pageHeight, resetKey]);

    useLayoutEffect(sync);

    // pictures and fonts arrive after the first measure
    useLayoutEffect(() => {
        const observer = new ResizeObserver(sync);

        for (const el of [columnRef.current, probeRef.current])
            if (el) observer.observe(el);

        return () => observer.disconnect();
    }, [sync]);

    const current =
        measured?.key === resetKey && measured.heights.length === blocks.length
            ? measured
            : null;

    const probes = useMemo(
        () =>
            current
                ? blocks.flatMap((block, i) =>
                      block.atoms > 1 &&
                      current.heights[i] >
                          roomFor(blocks, current, i, pageHeight) + 0.5
                          ? [i]
                          : []
                  )
                : [],
        [blocks, current, pageHeight]
    );

    const pieces = useMemo(
        () =>
            blocks.flatMap((block, i): Piece[] => {
                const prefix = current?.prefixes[i];

                if (prefix?.length !== block.atoms + 1 || !probes.includes(i))
                    return [{ block: i, from: 0, to: block.atoms }];

                return splitByPrefix(prefix, {
                    first: roomFor(blocks, current!, i, pageHeight),
                    page: pageHeight,
                    slack: block.slack,
                }).map((range) => ({ block: i, ...range }));
            }),
        [blocks, current, probes, pageHeight]
    );

    return { columnRef, probeRef, probes, pieces };
}
