'use client';

import { type ComponentProps, type ReactNode, useState } from 'react';
import { useTranslations } from 'next-intl';
import { BookOpen } from 'lucide-react';

import './spell-book.css';
import { BookSpread } from '@/components/common/book/BookSpread';
import { roomAbove } from '@/components/common/book/room-above';
import { LevelBookmarks } from '@/components/spells/book/LevelBookmarks';
import { SchoolBookmarks } from '@/components/spells/book/SchoolBookmarks';
import { SpellDetailPages } from '@/components/spells/book/SpellDetailPages';
import { SpellListPage } from '@/components/spells/book/SpellListPage';
import { useColumnPages, useElementSize } from '@/lib/hooks/common';
import {
    useSchoolFilter,
    useSpellBookTurns,
    useSpellPages,
} from '@/lib/hooks/spells';
import { NO_SCHOOL } from '@/lib/utils/spells/group-by-school';
import type { BookSpell } from '@/types/content/spells';

/** A narrower book has no room for the names on the school ribbons */
const NAMED_SCHOOLS_FROM = 1040;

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
        openAt: pick.pickedId,
    });

    const { ref: sizeRef, ...room } = useBookRoom(filter);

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

    const listPage = (
        <SpellListPage
            level={level}
            filter={filter}
            rows={list.rows}
            metrics={list.metrics}
            pick={{ ...pick, onPick: turns.toSpell }}
            schoolName={room.schoolName}
            onRoom={setListRoom}
        />
    );

    const detailPage = (
        <DetailSide
            flowRef={setFlow}
            columns={columns}
            back={
                !wide && showDetail && back && turns.leave
                    ? { label: back.label, run: turns.leave }
                    : undefined
            }
        >
            {detail}
        </DetailSide>
    );

    return (
        <div
            ref={(node) => {
                rootRef.current = node;
                sizeRef.current = node;
            }}
            className="sb"
            data-narrow={room.narrow || undefined}
            data-vaul-no-drag
        >
            <Bookmarks
                levels={{
                    level,
                    slotOf,
                    hideSlots,
                    onLevel: turns.toLevel,
                }}
                filter={filter}
                onSchool={turns.toSchool}
                narrow={room.narrow}
                rise={roomAbove(
                    room.size.height,
                    room.size.width / (wide ? 2 : 1)
                )}
            />
            <BookSpread
                bookRef={bookRef}
                className="sb-book"
                left={wide || !showDetail ? listPage : detailPage}
                right={wide ? detailPage : undefined}
                numbers={spreadNumbers(list, detail ? columns : undefined, {
                    wide,
                    showDetail,
                })}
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

/** The width of the book decides whether the school ribbons carry names */
function useBookRoom(filter: ReturnType<typeof useSchoolFilter>) {
    const t = useTranslations('spells.book');

    const { ref, size } = useElementSize<HTMLDivElement>({
        contentBox: true,
    });

    const narrow = size.width > 0 && size.width < NAMED_SCHOOLS_FROM;

    const school =
        filter.school === NO_SCHOOL ? t('noSchool') : filter.school;

    return {
        ref,
        size,
        narrow,
        schoolName: narrow && !filter.isAll ? school : undefined,
    };
}

/** Levels stick out of the top of the book, schools out of its left side */
function Bookmarks({
    levels,
    filter,
    onSchool,
    narrow,
    rise,
}: {
    levels: SpellBookPagesProps['page'];
    filter: ReturnType<typeof useSchoolFilter>;
    onSchool: (name: string) => void;
    narrow: boolean;
    /** Keeps the turning sheet inside the dialog */
    rise: number;
}) {
    return (
        <>
            <div className="sb-top" style={{ '--sb-rise': `${rise}px` } as object}>
                <LevelBookmarks {...levels} />
            </div>
            {filter.schools.length > 1 && (
                <div className="sb-side">
                    <SchoolBookmarks
                        schools={filter.schools}
                        active={filter.school}
                        countOf={filter.countOf}
                        onPick={onSchool}
                        narrow={narrow}
                    />
                </div>
            )}
        </>
    );
}

/** The page of the picked spell, or the word to pick one */
function DetailSide(props: ComponentProps<typeof SpellDetailPages>) {
    const t = useTranslations('spells.book');

    if (props.children) return <SpellDetailPages {...props} />;

    return (
        <div className="spell-book spell-book-muted flex h-full items-center justify-center italic">
            {t('pick')}
        </div>
    );
}

const pageNumber = ({ page, pages }: { page: number; pages: number }) =>
    pages > 1 ? `${page + 1} / ${pages}` : page + 1;

function spreadNumbers(
    list: { page: number; pages: number },
    detail: { page: number; pages: number } | undefined,
    { wide, showDetail }: { wide: boolean; showDetail: boolean }
) {
    const spell = detail && pageNumber(detail);

    return {
        left: wide || !showDetail ? pageNumber(list) : spell,
        right: wide || showDetail ? spell : undefined,
    };
}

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
