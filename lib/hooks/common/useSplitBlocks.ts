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
    measuredByRows,
    type Piece,
    probeBlocks,
    type SplitBlock,
    splitIntoPieces,
} from '@/lib/utils/common/book/split';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';

export type { SplitBlock };

interface Keyed extends Measured {
    key: string;
}

const heightOf = (el: Element) => el.getBoundingClientRect().height;

/** Prefix heights read off the rows of the whole block: what is not rows, plus the first k of them */
function rowPrefixes(el: Element, { rows, atoms }: SplitBlock) {
    const rects = Array.from(el.querySelectorAll(rows!), (row) =>
        row.getBoundingClientRect()
    ).slice(-atoms);

    if (rects.length !== atoms) return undefined;

    const { top } = rects[0];

    const frame = heightOf(el) - (rects[atoms - 1].bottom - top);

    return [frame, ...rects.map((rect) => frame + rect.bottom - top)];
}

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

        const whole = Array.from(column.children);

        blocks.forEach((block, i) => {
            if (!measuredByRows(block) || !whole[i]) return;

            const read = rowPrefixes(whole[i], block);

            if (read) prefixes[i] = read;
        });

        const next: Keyed = {
            key: resetKey,
            gap: parseFloat(getComputedStyle(column).rowGap) || 0,
            heights: whole.map(heightOf),
            prefixes,
        };

        setMeasured((prev) => (jsonEqual(prev, next) ? prev : next));
    }, [blocks, pageHeight, resetKey]);

    const current =
        measured?.key === resetKey && measured.heights.length === blocks.length
            ? measured
            : null;

    const probes = useMemo(
        () =>
            current
                ? probeBlocks(blocks, current, pageHeight).filter(
                      (i) => !measuredByRows(blocks[i])
                  )
                : [],
        [blocks, current, pageHeight]
    );

    // a new set of copies has to be read; nothing else changes what is laid out
    useLayoutEffect(sync, [sync, probes]);

    // pictures and fonts arrive after the first measure
    useLayoutEffect(() => {
        const observer = new ResizeObserver(sync);

        for (const el of [columnRef.current, probeRef.current])
            if (el) observer.observe(el);

        return () => observer.disconnect();
    }, [sync]);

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
