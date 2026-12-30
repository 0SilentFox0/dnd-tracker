'use client';

import { type ReactNode, useState } from 'react';
import { useTranslations } from 'next-intl';
import { BookOpen } from 'lucide-react';

import './spell-book.css';
import { BookSpread } from '@/components/common/book/BookSpread';
import { LevelBookmarks } from '@/components/spells/book/LevelBookmarks';
import { SpellDetailPages } from '@/components/spells/book/SpellDetailPages';
import { SpellListPage } from '@/components/spells/book/SpellListPage';
import { useColumnPages } from '@/lib/hooks/common';
import {
    useSchoolFilter,
    useSpellBookTurns,
    useSpellPages,
} from '@/lib/hooks/spells';
import type { BookSpell } from '@/types/content/spells';

export interface SpellBookPagesProps {
    byLevel: Record<number, BookSpell[]>;
    page: {
        level: number;
        slotOf: (level: number) => number;
        hideSlots?: boolean;
        onLevel: (level: number) => void;
    };
    pick: {
        pickedId: string | null;
        onPick: (spell: BookSpell) => void;
        formulaOf?: (spell: BookSpell) => string;
        badgeOf?: (spell: BookSpell) => string | undefined;
    };
    layout: {
        wide: boolean;
        showDetail: boolean;
        /** One page only: the way from the spell back to the list */
        back?: { label: string; run: () => void };
    };
    detail: ReactNode;
    turnMs?: number;
}

export function SpellBookPages({
    byLevel,
    page,
    pick,
    layout,
    detail,
    turnMs,
}: SpellBookPagesProps) {
    const t = useTranslations('spells.book');

    const { level, slotOf, hideSlots, onLevel } = page;

    const { wide, showDetail, back } = layout;

    const filter = useSchoolFilter(byLevel, level);

    const [listRoom, setListRoom] = useState({ height: 0, width: 0 });

    const list = useSpellPages(filter.shown, {
        room: listRoom,
        wide,
        headings: filter.isAll,
        resetKey: `${level}:${filter.school}`,
    });

    const { setFlow, ...columns } = useColumnPages(
        `${level}:${pick.pickedId ?? ''}`
    );

    const { rootRef, bookRef, ...turns } = useSpellBookTurns({
        list,
        detail: columns,
        level: { current: level, set: onLevel },
        school: {
            current: filter.school,
            all: filter.schools,
            set: filter.setSchool,
        },
        pick: pick.onPick,
        layout: { wide, showDetail, back: back?.run },
        turnMs,
    });

    const detailShown = wide || showDetail;

    const listPage = (
        <SpellListPage
            level={level}
            filter={filter}
            rows={list.rows}
            metrics={list.metrics}
            pick={{ ...pick, onPick: turns.toSpell }}
            onSchool={turns.toSchool}
            onRoom={setListRoom}
        />
    );

    const detailPage = detail ? (
        <SpellDetailPages
            flowRef={setFlow}
            columns={columns}
            back={
                !wide && showDetail && back && turns.leave
                    ? { label: back.label, run: turns.leave }
                    : undefined
            }
        >
            {detail}
        </SpellDetailPages>
    ) : (
        <div className="spell-book spell-book-muted flex h-full items-center justify-center italic">
            {t('pick')}
        </div>
    );

    const listNumber = pageNumber(list);

    const detailNumber = detail ? pageNumber(columns) : undefined;

    return (
        <div ref={rootRef} className="sb" data-vaul-no-drag>
            <LevelBookmarks
                level={level}
                slotOf={slotOf}
                hideSlots={hideSlots}
                onLevel={turns.toLevel}
            />
            <BookSpread
                bookRef={bookRef}
                className="sb-book"
                left={wide || !showDetail ? listPage : detailPage}
                right={wide ? detailPage : undefined}
                numbers={{
                    left: wide || !showDetail ? listNumber : detailNumber,
                    right: detailShown ? detailNumber : undefined,
                }}
                turning={{
                    back: turns.back,
                    forward: turns.forward,
                    labels: {
                        back: t('previousPage'),
                        forward: t('nextPage'),
                    },
                }}
            />
        </div>
    );
}

const pageNumber = ({ page, pages }: { page: number; pages: number }) =>
    pages > 1 ? `${page + 1} / ${pages}` : page + 1;

export function EmptySpellBook({ text }: { text: string }) {
    const t = useTranslations('spells.book');

    return (
        <div className="ds-panel flex min-h-56 flex-col items-center justify-center gap-3 rounded-xl px-6 py-10 text-center">
            <BookOpen aria-hidden className="size-10 text-hud-accent-fg" />
            <h3 className="hud-title text-xl text-hud-ink">{t('title')}</h3>
            <p className="max-w-md text-base text-hud-muted">{text}</p>
        </div>
    );
}
