'use client';

import { type CSSProperties, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { TableOfContents } from 'lucide-react';

import { BookBlockView } from './BookBlockView';
import { BookContents } from './BookContents';
import { BookSearch } from './BookSearch';

import './rule-book.css';
import { BookSpread } from '@/components/common/book/BookSpread';
import { FitPage } from '@/components/common/book/FitPage';
import { Button } from '@/components/ui/button';
import { SideSheet } from '@/components/ui/side-sheet';
import { useElementSize, useMediaQuery } from '@/lib/hooks/common';
import { useRuleBook } from '@/lib/hooks/rule-book';
import type { Piece } from '@/lib/utils/common/book/split';
import type { BookSectionId, BookSectionView } from '@/types/rule-book';

const ONE_PAGE = '(max-width: 1023px), (max-height: 619px)';

const SIDE_CONTENTS = '(min-width: 1280px) and (min-height: 620px)';

/** The bar above the book */
const BAR = 52;

/** Must match the perspective of the turn in book.css */
const PERSPECTIVE = 4000;

/** The turning sheet rises above the book by perspective; this much keeps it under the header */
function roomAbove(height: number, pageWidth: number) {
    const k = (0.72 * pageWidth) / (PERSPECTIVE - pageWidth);

    return Math.max(BAR, Math.ceil((height * k) / (2 + k)) + 8);
}

/** Sections that exist in every campaign */
const ALWAYS: readonly BookSectionId[] = ['system', 'settings'];

export function RuleBook({
    campaignId,
    sections,
}: {
    campaignId: string;
    sections: BookSectionView[];
}) {
    const t = useTranslations('ruleBook');

    const single = useMediaQuery(ONE_PAGE);

    const sideContents = useMediaQuery(SIDE_CONTENTS, true);

    const step = single ? 1 : 2;

    const { ref: areaRef, size: area } = useElementSize<HTMLDivElement>();

    const { ref: pageRef, size: page } = useElementSize<HTMLDivElement>({
        contentBox: true,
    });

    const [contentsOpen, setContentsOpen] = useState(false);

    const notes = useMemo(() => {
        const last = sections[sections.length - 1].id;

        const empty = sections.every((s) => ALWAYS.includes(s.id));

        return {
            ...(empty && { system: [t('empty')] }),
            [last]: [
                ...(empty && last === 'system' ? [t('empty')] : []),
                t('footnote'),
            ],
        };
    }, [sections, t]);

    const {
        section,
        sectionIndex,
        blocks,
        atomsOf,
        pieces,
        probes,
        paging,
        actions,
        search,
        bookRef,
        headingRef,
        columnRef,
        probeRef,
        measureRef,
    } = useRuleBook(sections, {
        step,
        pageHeight: page.height,
        pageWidth: page.width,
        notes,
    });

    const view = (piece: Piece) => (
        <BookBlockView
            key={`${section.id}:${piece.block}:${piece.from}`}
            block={blocks[piece.block]}
            from={piece.from}
            to={piece.to}
            section={{ id: section.id, number: sectionIndex + 1 }}
            campaignId={campaignId}
        />
    );

    const pageContent = (at: number) => {
        const range = paging.pages[at];

        return range ? (
            <FitPage key={`${section.id}:${at}`}>
                {pieces.slice(range.from, range.to).map(view)}
            </FitPage>
        ) : null;
    };

    const contents = (
        <BookContents
            sections={sections}
            current={{ section: section.id, blocks: paging.visible }}
            onOpen={(id, block) => {
                setContentsOpen(false);
                actions.open(id, block);
            }}
        />
    );

    const bookWidth = Math.min(area.width, single ? 640 : 1360);

    const room = roomAbove(area.height, bookWidth / step);

    const measureStyle = { width: page.width };

    return (
        <div
            className="rb-screen"
            style={{ '--rb-page-h': `${page.height || 600}px` } as CSSProperties}
        >
            <h1 ref={headingRef} tabIndex={-1} className="sr-only">
                {section.title}
            </h1>
            <aside className="rb-aside">{contents}</aside>
            <div ref={areaRef} className="rb-main">
                <div
                    className="rb-stage"
                    style={{
                        width: bookWidth || '100%',
                        paddingTop: room,
                    }}
                >
                    <div className="rb-bar" style={{ top: room - BAR }}>
                        {!sideContents && (
                            <Button
                                type="button"
                                variant="ghost"
                                className="rb-contents-open"
                                onClick={() => setContentsOpen(true)}
                            >
                                <TableOfContents aria-hidden />
                                {t('toc')}
                            </Button>
                        )}
                        <BookSearch
                            query={search.query}
                            onQuery={search.setQuery}
                            hits={search.hits}
                            sections={sections}
                            onPick={(hit) =>
                                actions.open(hit.section, hit.block, hit.atom)
                            }
                        />
                    </div>
                    <BookSpread
                        bookRef={bookRef}
                        className="rb-book"
                        left={
                            <div ref={pageRef} className="rb-page">
                                {pageContent(paging.page)}
                            </div>
                        }
                        right={
                            single ? undefined : (
                                <div className="rb-page">
                                    {pageContent(paging.page + 1)}
                                </div>
                            )
                        }
                        numbers={{
                            left: paging.page + 1,
                            right:
                                paging.page + 1 < paging.pages.length
                                    ? paging.page + 2
                                    : undefined,
                        }}
                        turning={{
                            back: actions.prev,
                            forward: actions.next,
                            labels: {
                                back: t('screen.previous'),
                                forward: t('screen.next'),
                            },
                        }}
                    />
                </div>
            </div>
            <div className="rb-measure book-page" aria-hidden inert>
                <div
                    ref={columnRef}
                    className="book-column"
                    style={measureStyle}
                >
                    {blocks.map((block, i) => (
                        <div key={`${section.id}:${i}`}>
                            {view({
                                block: i,
                                from: 0,
                                to: Number.MAX_SAFE_INTEGER,
                            })}
                        </div>
                    ))}
                </div>
                <div
                    ref={probeRef}
                    className="book-column"
                    style={measureStyle}
                >
                    {probes.flatMap((i) =>
                        Array.from(
                            { length: (atomsOf(i) ?? 0) + 1 },
                            (_, k) => (
                                <div key={`${i}:${k}`} data-probe={i}>
                                    {view({ block: i, from: 0, to: k })}
                                </div>
                            )
                        )
                    )}
                </div>
                <div
                    ref={measureRef}
                    className="book-column"
                    style={measureStyle}
                >
                    {pieces.map((piece) => (
                        <div key={`${section.id}:${piece.block}:${piece.from}`}>
                            {view(piece)}
                        </div>
                    ))}
                </div>
            </div>
            <SideSheet
                open={contentsOpen && !sideContents}
                onOpenChange={setContentsOpen}
                side="left"
                title={t('toc')}
                closeLabel={t('screen.close')}
                className="rb-sheet z-[60]"
            >
                {contents}
            </SideSheet>
        </div>
    );
}
