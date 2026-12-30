'use client';

import { type RefObject, useCallback, useMemo } from 'react';

import { BookBlockView } from './BookBlockView';

import type { Piece } from '@/lib/utils/common/book/split';
import type { RuleBlock } from '@/lib/utils/rule-book/blocks';
import type { BookSectionId } from '@/types/rule-book';

/** How a piece of the section is drawn, on a page and in the measuring copies; all stable */
export function useBookCopies({
    campaignId,
    section: { id, number },
    blocks,
    atomsOf,
    pieces,
    probes,
    openBlock,
    columnRef,
    probeRef,
    measureRef,
}: {
    campaignId: string;
    section: { id: BookSectionId; number: number };
    blocks: RuleBlock[];
    atomsOf: (block: number) => number | undefined;
    pieces: Piece[];
    probes: number[];
    openBlock: (block: number) => void;
    columnRef: RefObject<HTMLDivElement | null>;
    probeRef: RefObject<HTMLDivElement | null>;
    measureRef: RefObject<HTMLDivElement | null>;
}) {
    const view = useCallback(
        (piece: Piece) => (
            <BookBlockView
                key={`${id}:${piece.block}:${piece.from}`}
                block={blocks[piece.block]}
                from={piece.from}
                to={piece.to}
                section={{ id, number }}
                campaignId={campaignId}
                onOpen={openBlock}
            />
        ),
        [id, number, blocks, campaignId, openBlock]
    );

    const refs = useMemo(
        () => ({ columnRef, probeRef, measureRef }),
        [columnRef, probeRef, measureRef]
    );

    const content = useMemo(
        () => ({ blocks, pieces, probes, atomsOf, view }),
        [blocks, pieces, probes, atomsOf, view]
    );

    return { view, refs, content };
}
