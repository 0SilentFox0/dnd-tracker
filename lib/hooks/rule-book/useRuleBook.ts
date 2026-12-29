'use client';

import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';

import { useBookKeys } from '@/lib/hooks/common/input/useBookKeys';
import { useBookPages } from '@/lib/hooks/common/useBookPages';
import { usePageTurn } from '@/lib/hooks/common/usePageTurn';
import {
    type SplitBlock,
    useSplitBlocks,
} from '@/lib/hooks/common/useSplitBlocks';
import { finishTurn } from '@/lib/utils/common/browser/page-turn';
import {
    blockAtoms,
    type RuleBlock,
    sectionBlocks,
} from '@/lib/utils/rule-book/blocks';
import { searchBook } from '@/lib/utils/rule-book/search';
import type { BookSectionId, BookSectionView } from '@/types/rule-book';

const HASH = '#book-';

/** Text parts are lines, their pieces may come out a line higher than measured */
const TEXT_SLACK = 30;

/** From this page width the list of rules stands in two columns */
const TWO_COLUMNS = 300;

/** Rows of the list of rules that may not be left alone on a page */
const MIN_LIST_TAIL = 3;

/** Where the reader is: a part of a block, so that a re-layout keeps the place */
interface Position {
    section: BookSectionId;
    block: number;
    atom: number;
}

const startOf = (section: BookSectionId): Position => ({
    section,
    block: 0,
    atom: 0,
});

const endOf = (section: BookSectionId): Position => ({
    section,
    block: Infinity,
    atom: 0,
});

const noChanges = () => () => {};

const sectionOfHash = (sections: BookSectionView[], hash: string) =>
    hash.startsWith(HASH)
        ? sections.find((s) => s.id === hash.slice(HASH.length))?.id
        : undefined;

const splitBlockOf = (block: RuleBlock): SplitBlock => ({
    atoms: blockAtoms(block),
    keepWithNext: block.kind === 'ribbon' || block.kind === 'chapter',
    slack: block.kind === 'node' ? TEXT_SLACK : 0,
    splitInPlace: block.kind === 'node',
    ...(block.kind === 'contents' && {
        minTail: MIN_LIST_TAIL,
        redundantUpTo: block.entries[block.entries.length - 1].block,
    }),
});

export function useRuleBook(
    sections: BookSectionView[],
    layout: {
        /** Pages seen at once */
        step: number;
        pageHeight: number;
        pageWidth: number;
        /** Lines added after the last block of a section */
        notes?: Partial<Record<BookSectionId, readonly string[]>>;
    }
) {
    const { step, pageHeight, pageWidth, notes } = layout;

    const hash = useSyncExternalStore(
        noChanges,
        () => window.location.hash,
        () => ''
    );

    const [chosen, setPosition] = useState<Position | null>(null);

    // until the reader moves, the address decides where the book is open
    const position =
        chosen ?? startOf(sectionOfHash(sections, hash) ?? sections[0].id);

    const [query, setQuery] = useState('');

    const headingRef = useRef<HTMLHeadingElement | null>(null);

    const { bookRef, turn } = usePageTurn();

    const sectionIndex = Math.max(
        0,
        sections.findIndex((s) => s.id === position.section)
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
                    splitBlocks[piece.block]?.keepWithNext ? [i] : []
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

    const page = spreadOf(position);

    const positionOfPage = (at: number): Position => {
        const piece = pieces[pages[at].from];

        return { section: section.id, block: piece.block, atom: piece.from };
    };

    const move = (direction: 'forward' | 'back', next: Position) => {
        turn(direction, () => setPosition(next));

        if (next.section !== section.id)
            window.history.replaceState(null, '', HASH + next.section);

        headingRef.current?.focus({ preventScroll: true });
    };

    const nextSection = sections[sectionIndex + 1];

    const prevSection = sections[sectionIndex - 1];

    const next =
        page + step < pages.length
            ? () => move('forward', positionOfPage(page + step))
            : nextSection && (() => move('forward', startOf(nextSection.id)));

    const prev =
        page > 0
            ? () => move('back', positionOfPage(Math.max(0, page - step)))
            : prevSection && (() => move('back', endOf(prevSection.id)));

    const open = (id: BookSectionId, block = 0, atom = 0) => {
        const to = sections.findIndex((s) => s.id === id);

        if (to < 0) return;

        const target = { section: id, block, atom };

        if (to !== sectionIndex) {
            move(to > sectionIndex ? 'forward' : 'back', target);

            return;
        }

        const spread = spreadOf(target);

        if (spread === page) setPosition(target);
        else move(spread > page ? 'forward' : 'back', target);
    };

    const actions = { next, prev, open };

    useBookKeys({ back: prev, forward: next });

    const latest = useRef(actions);

    useLayoutEffect(() => {
        latest.current = actions;
    });

    // a new size re-lays the pages, the copies on a turning sheet are stale
    useLayoutEffect(() => {
        if (bookRef.current) finishTurn(bookRef.current);
    }, [bookRef, pageWidth, pageHeight]);

    useEffect(() => {
        const onHash = () => {
            const id = sectionOfHash(sections, window.location.hash);

            if (id) latest.current.open(id);
        };

        window.addEventListener('hashchange', onHash);

        return () => window.removeEventListener('hashchange', onHash);
    }, [sections]);

    const hits = useMemo(() => searchBook(sections, query), [sections, query]);

    const shown = pages.slice(page, page + step);

    return {
        section,
        sectionIndex,
        blocks,
        atomsOf: (block: number) => splitBlocks[block]?.atoms,
        pieces,
        probes: split.probes,
        paging: {
            pages,
            page,
            shown,
            /** Blocks seen on the open spread */
            visible: shown.flatMap(({ from, to }) =>
                pieces.slice(from, to).map((p) => p.block)
            ),
        },
        bookRef,
        headingRef,
        columnRef: split.columnRef,
        probeRef: split.probeRef,
        measureRef: paging.measureRef,
        actions,
        search: { query, setQuery, hits },
    };
}
