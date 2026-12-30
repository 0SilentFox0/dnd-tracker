'use client';

import type { ReactNode, RefObject } from 'react';
import { useTranslations } from 'next-intl';

import { BookSpread } from '@/components/common/book/BookSpread';
import { FitPage } from '@/components/common/book/FitPage';
import type { PageRange } from '@/lib/utils/common/book/paginate';
import type { Piece } from '@/lib/utils/common/book/split';

/** The open book: one page or a spread of the section */
export function BookSheets({
    bookRef,
    pageRef,
    single,
    section,
    turns,
}: {
    bookRef: RefObject<HTMLDivElement | null>;
    pageRef: RefObject<HTMLDivElement | null>;
    single: boolean;
    section: {
        id: string;
        paging: { pages: PageRange[]; page: number };
        pieces: Piece[];
        view: (piece: Piece) => ReactNode;
        /** The lore chapter a page continues */
        runningOf: (first: number) => string | undefined;
    };
    turns: { back: (() => void) | undefined; forward: (() => void) | undefined };
}) {
    const t = useTranslations('ruleBook.screen');

    const {
        id,
        pieces,
        view,
        runningOf,
        paging: { pages, page },
    } = section;

    const content = (at: number) => {
        const range = pages[at];

        return range ? (
            <FitPage key={`${id}:${at}`}>
                {pieces.slice(range.from, range.to).map(view)}
            </FitPage>
        ) : null;
    };

    const numberOf = (at: number) => {
        const first = pieces[pages[at]?.from];

        const running = first && runningOf(first.block);

        return (
            <>
                {running && <span className="rb-running">{running}</span>}
                <span>
                    {at + 1} / {pages.length}
                </span>
            </>
        );
    };

    return (
        <BookSpread
            bookRef={bookRef}
            className="rb-book"
            left={
                <div ref={pageRef} className="rb-page">
                    {content(page)}
                </div>
            }
            right={
                single ? undefined : (
                    <div className="rb-page">{content(page + 1)}</div>
                )
            }
            numbers={{
                left: numberOf(page),
                right:
                    page + 1 < pages.length ? numberOf(page + 1) : undefined,
            }}
            turning={{
                ...turns,
                labels: { back: t('previous'), forward: t('next') },
            }}
        />
    );
}
