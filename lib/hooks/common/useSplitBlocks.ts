'use client';

import {
    type RefObject,
    useCallback,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';

import {
    type Measured,
    type Piece,
    probeBlocks,
    type SplitBlock,
    splitIntoPieces,
} from '@/lib/utils/common/book/split';

export type { SplitBlock };

interface Keyed extends Measured {
    key: string;
}

const heightOf = (el: Element) => el.getBoundingClientRect().height;

/**
 * Divides the blocks that do not fit their page. `columnRef` holds every block whole; `probeRef` holds,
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

    const [measured, setMeasured] = useState<Keyed | null>(null);

    const sync = useCallback(() => {
        const column = columnRef.current;

        if (!column || pageHeight <= 0) return;

        const prefixes: Record<number, number[]> = {};

        for (const el of Array.from(probeRef.current?.children ?? [])) {
            const block = Number(el.getAttribute('data-probe'));

            (prefixes[block] ??= []).push(heightOf(el));
        }

        const next: Keyed = {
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
        () => (current ? probeBlocks(blocks, current, pageHeight) : []),
        [blocks, current, pageHeight]
    );

    const pieces = useMemo(
        () =>
            current
                ? splitIntoPieces(blocks, current, pageHeight)
                : blocks.map(({ atoms }, i) => ({
                      block: i,
                      from: 0,
                      to: atoms,
                  })),
        [blocks, current, pageHeight]
    );

    return { columnRef, probeRef, probes, pieces };
}
