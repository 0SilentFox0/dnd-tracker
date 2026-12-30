'use client';

import { useCallback, useMemo } from 'react';

import { useBookPages } from '@/lib/hooks/common/useBookPages';
import {
    type SplitBlock,
    useSplitBlocks,
} from '@/lib/hooks/common/useSplitBlocks';
import { richText } from '@/lib/utils/common/book/rich-slice';
import {
    blockAtoms,
    type RuleBlock,
    sectionBlocks,
} from '@/lib/utils/rule-book/blocks';
import type { BookSectionId, BookSectionView } from '@/types/rule-book';

/** Text parts are lines, their pieces may come out a line higher than measured */
const TEXT_SLACK = 30;

/** From this page width the list of rules stands in two columns */
const TWO_COLUMNS = 300;

/** Rows of the list of rules that may not be left alone on a page */
const MIN_LIST_TAIL = 3;

const LIST_ROWS = '.rb-rich > :is(ul, ol) > li';

const TABLE_ROWS = '.rb-rich > table tr';

/** Where the reader is: a part of a block, so that a re-layout keeps the place */
export interface Position {
    section: BookSectionId;
    block: number;
    atom: number;
}

export interface BookLayout {
    /** Pages seen at once */
    step: number;
    pageHeight: number;
    pageWidth: number;
    /** Lines added after the last block of a section */
    notes?: Partial<Record<BookSectionId, readonly string[]>>;
}

function rowsOf(block: RuleBlock) {
    if (block.kind !== 'node') return undefined;

    const { type } = block.node;

    if (type === 'table') return TABLE_ROWS;

    return type === 'bulletList' || type === 'orderedList'
        ? LIST_ROWS
        : undefined;
}

/** Characters: a longer paragraph before a list is a text of its own, moving it would leave a hole */
const LEAD_IN_MAX = 160;

const isList = (block: RuleBlock | undefined) =>
    block?.kind === 'node' &&
    (block.node.type === 'bulletList' || block.node.type === 'orderedList');

const splitBlockOf = (
    block: RuleBlock,
    at: number,
    blocks: RuleBlock[]
): SplitBlock => ({
    atoms: blockAtoms(block),
    rows: rowsOf(block),
    keepWithNext:
        block.kind === 'ribbon' ||
        block.kind === 'chapter' ||
        (block.kind === 'node' && block.node.type === 'heading'),
    introduces:
        block.kind === 'node' &&
        block.node.type === 'paragraph' &&
        richText(block.node).length <= LEAD_IN_MAX &&
        isList(blocks[at + 1]),
    slack: block.kind === 'node' ? TEXT_SLACK : 0,
    splitInPlace: block.kind === 'node',
    ...(block.kind === 'contents' && {
        minTail: MIN_LIST_TAIL,
        redundantUpTo: block.entries[block.entries.length - 1].block,
    }),
});

/** The blocks of the open section, divided into pages */
export function useBookLayout(
    sections: BookSectionView[],
    open: BookSectionId,
    layout: BookLayout
) {
    const { step, pageHeight, pageWidth, notes } = layout;

    const sectionIndex = Math.max(
        0,
        sections.findIndex((s) => s.id === open)
    );

    const section = sections[sectionIndex];

    const columns = pageWidth >= TWO_COLUMNS ? 2 : 1;

    const blocks = useMemo(
        () => sectionBlocks(section, notes?.[section.id], columns),
        [section, notes, columns]
    );

    const splitBlocks = useMemo(() => blocks.map(splitBlockOf), [blocks]);

    const layoutKey = `${section.id}:${Math.round(pageWidth)}:${Math.round(pageHeight)}`;

    const split = useSplitBlocks({
        blocks: splitBlocks,
        pageHeight,
        resetKey: layoutKey,
    });

    const { pieces } = split;

    const keepWithNext = useMemo(
        () =>
            new Set(
                pieces.flatMap((piece, i) =>
                    piece.keep || splitBlocks[piece.block]?.keepWithNext
                        ? [i]
                        : []
                )
            ),
        [pieces, splitBlocks]
    );

    const paging = useBookPages({
        blocks: pieces.length,
        pageHeight,
        keepWithNext,
        resetKey: `${layoutKey}:${pieces.map((p) => `${p.block}.${p.from}.${p.to}`).join()}`,
    });

    const { pages, pageOf } = paging;

    const spreadOf = useCallback(
        ({ block, atom }: Position) => {
            const after = pieces.findIndex(
                (p) => p.block > block || (p.block === block && p.from > atom)
            );

            const piece = (after < 0 ? pieces.length : after) - 1;

            const page = pageOf(Math.max(0, piece));

            return page - (page % step);
        },
        [pieces, pageOf, step]
    );

    const positionOfPage = (at: number): Position => {
        const piece = pieces[pages[at].from];

        return { section: section.id, block: piece.block, atom: piece.from };
    };

    const atomsOf = useCallback(
        (block: number) => splitBlocks[block]?.atoms,
        [splitBlocks]
    );

    return {
        section,
        sectionIndex,
        blocks,
        atomsOf,
        pieces,
        split,
        pages,
        measureRef: paging.measureRef,
        spreadOf,
        positionOfPage,
    };
}
