'use client';

import { memo, type ReactNode, type RefObject } from 'react';

import type { Piece } from '@/lib/utils/common/book/split';

/**
 * Laid out unseen: whole blocks, their partial prefixes and the final pieces, to be measured.
 * Memoized: a page turn must not redraw the copies.
 */
export const BookMeasure = memo(function BookMeasure({
    sectionId,
    width,
    refs,
    content,
}: {
    sectionId: string;
    width: number;
    refs: {
        columnRef: RefObject<HTMLDivElement | null>;
        probeRef: RefObject<HTMLDivElement | null>;
        measureRef: RefObject<HTMLDivElement | null>;
    };
    content: {
        blocks: readonly unknown[];
        pieces: Piece[];
        probes: number[];
        atomsOf: (block: number) => number | undefined;
        view: (piece: Piece) => ReactNode;
    };
}) {
    const { columnRef, probeRef, measureRef } = refs;

    const { blocks, pieces, probes, atomsOf, view } = content;

    const style = { width };

    return (
        <div className="rb-measure book-page" aria-hidden inert>
            <div ref={columnRef} className="book-column" style={style}>
                {blocks.map((_, i) => (
                    <div key={`${sectionId}:${i}`}>
                        {view({
                            block: i,
                            from: 0,
                            to: Number.MAX_SAFE_INTEGER,
                        })}
                    </div>
                ))}
            </div>
            <div ref={probeRef} className="book-column" style={style}>
                {probes.flatMap((i) =>
                    Array.from({ length: (atomsOf(i) ?? 0) + 1 }, (_, k) => (
                        <div key={`${i}:${k}`} data-probe={i}>
                            {view({ block: i, from: 0, to: k })}
                        </div>
                    ))
                )}
            </div>
            <div ref={measureRef} className="book-column" style={style}>
                {pieces.map((piece) => (
                    <div key={`${sectionId}:${piece.block}:${piece.from}`}>
                        {view(piece)}
                    </div>
                ))}
            </div>
        </div>
    );
});
