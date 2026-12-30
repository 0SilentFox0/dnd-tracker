'use client';

import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';

import {
    type BookLayout,
    type Position,
    useBookLayout,
} from './useBookLayout';

import { useBookKeys } from '@/lib/hooks/common/input/useBookKeys';
import { usePageTurn } from '@/lib/hooks/common/usePageTurn';
import { finishTurn } from '@/lib/utils/common/browser/page-turn';
import { addressOf, placeOfAddress } from '@/lib/utils/rule-book/address';
import { chapterAt } from '@/lib/utils/rule-book/blocks';
import type { BookSectionId, BookSectionView } from '@/types/rule-book';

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

export function useRuleBook(
    sections: BookSectionView[],
    layout: BookLayout
) {
    const { step, pageHeight, pageWidth } = layout;

    const hash = useSyncExternalStore(
        noChanges,
        () => window.location.hash,
        () => ''
    );

    const [chosen, setPosition] = useState<Position | null>(null);

    // until the reader moves, the address decides where the book is open
    const position =
        chosen ?? placeOfAddress(sections, hash) ?? startOf(sections[0].id);

    const headingRef = useRef<HTMLHeadingElement | null>(null);

    const { bookRef, turn } = usePageTurn();

    const book = useBookLayout(sections, position.section, layout);

    const { section, sectionIndex, pages, spreadOf, positionOfPage } = book;

    const page = spreadOf(position);

    const move = (direction: 'forward' | 'back', next: Position) => {
        turn(direction, () => setPosition(next));
        headingRef.current?.focus({ preventScroll: true });
    };

    const chapter = chapterAt(book.blocks, position.block)?.id;

    // a reload returns to the same chapter; no new history entries
    useEffect(() => {
        if (chosen)
            window.history.replaceState(
                null,
                '',
                addressOf(section.id, chapter)
            );
    }, [chosen, section.id, chapter]);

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
            const place = placeOfAddress(sections, window.location.hash);

            if (place) latest.current.open(place.section, place.block);
        };

        window.addEventListener('hashchange', onHash);

        return () => window.removeEventListener('hashchange', onHash);
    }, [sections]);

    const openBlock = useCallback(
        (block: number) => latest.current.open(section.id, block),
        [section.id]
    );

    return {
        section,
        sectionIndex,
        chapter,
        blocks: book.blocks,
        atomsOf: book.atomsOf,
        pieces: book.pieces,
        probes: book.split.probes,
        paging: { pages, page },
        bookRef,
        headingRef,
        columnRef: book.split.columnRef,
        probeRef: book.split.probeRef,
        measureRef: book.measureRef,
        actions,
        openBlock,
    };
}
