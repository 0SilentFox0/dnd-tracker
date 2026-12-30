'use client';

import type { CSSProperties } from 'react';

import { BookBar } from './BookBar';
import { BookMeasure } from './BookMeasure';
import { BookSheets } from './BookSheets';
import { PlayerViewStrip } from './PlayerViewStrip';
import { useBookCopies } from './useBookCopies';

import './rule-book.css';
import { roomAbove } from '@/components/common/book/room-above';
import { useElementSize, useMediaQuery } from '@/lib/hooks/common';
import { useBookNotes, useFoundWord, useRuleBook } from '@/lib/hooks/rule-book';
import { runningTitle } from '@/lib/utils/rule-book/blocks';
import type { BookSectionView } from '@/types/rule-book';

const ONE_PAGE = '(max-width: 1023px), (max-height: 619px)';

/** The row of bookmarks and search above the book */
const BAR = 52;

// rounding of glyph boxes must not push the last line over the edge
const RESERVE = 2;

export function RuleBook({
    campaignId,
    sections,
    preview,
}: {
    campaignId: string;
    sections: BookSectionView[];
    /** The DM looks at the book as the players do */
    preview?: { noLore: boolean };
}) {
    const single = useMediaQuery(ONE_PAGE);

    const step = single ? 1 : 2;

    const { ref: areaRef, size: area } = useElementSize<HTMLDivElement>();

    const { ref: pageRef, size: page } = useElementSize<HTMLDivElement>({
        contentBox: true,
    });

    const notes = useBookNotes(sections);

    const {
        section,
        sectionIndex,
        chapter,
        blocks,
        atomsOf,
        pieces,
        probes,
        paging,
        actions,
        openBlock,
        bookRef,
        headingRef,
        columnRef,
        probeRef,
        measureRef,
    } = useRuleBook(sections, {
        step,
        pageHeight: Math.max(0, page.height - RESERVE),
        pageWidth: page.width,
        notes,
    });

    const flash = useFoundWord(bookRef);

    const { view, refs, content } = useBookCopies({
        campaignId,
        section: { id: section.id, number: sectionIndex + 1 },
        blocks,
        atomsOf,
        pieces,
        probes,
        openBlock,
        columnRef,
        probeRef,
        measureRef,
    });

    // keeps the turning sheet under the header
    const room = Math.max(BAR, roomAbove(area.height, area.width / step));

    return (
        <div
            className="rb-screen"
            style={{ '--rb-page-h': `${page.height || 600}px` } as CSSProperties}
        >
            <h1 ref={headingRef} tabIndex={-1} className="sr-only">
                {section.title}
            </h1>
            {preview && (
                <PlayerViewStrip
                    campaignId={campaignId}
                    place={{ section: section.id, chapter }}
                    noLore={preview.noLore}
                />
            )}
            <div ref={areaRef} className="rb-main">
                <div className="rb-stage" style={{ paddingTop: room }}>
                    <BookBar
                        top={room - BAR}
                        sections={sections}
                        active={section.id}
                        onOpen={actions.open}
                        onFound={flash}
                    />
                    <BookSheets
                        bookRef={bookRef}
                        pageRef={pageRef}
                        single={single}
                        section={{
                            id: section.id,
                            paging,
                            pieces,
                            view,
                            runningOf: (first) => runningTitle(blocks, first),
                        }}
                        turns={{ back: actions.prev, forward: actions.next }}
                    />
                </div>
            </div>
            <BookMeasure
                sectionId={section.id}
                width={page.width}
                refs={refs}
                content={content}
            />
        </div>
    );
}
