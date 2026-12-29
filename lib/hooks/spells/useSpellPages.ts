'use client';

import { useMemo, useState } from 'react';

import {
    paginateSpells,
    spellListMetrics,
    type SpellSchoolGroup,
} from '@/lib/utils/spells/book-pages';

export function useSpellPages(
    groups: SpellSchoolGroup[],
    opts: {
        room: { height: number; width: number };
        wide: boolean;
        /** Default: true */
        headings?: boolean;
        /** The page is kept while it stays the same */
        resetKey?: string;
    }
) {
    const { room, wide, headings = true, resetKey = '' } = opts;

    const [stored, setStored] = useState({ key: resetKey, page: 0 });

    const { row, heading, columns } = spellListMetrics(room, wide);

    const { height } = room;

    const sheets = useMemo(
        () =>
            paginateSpells(groups, {
                height,
                row,
                heading: headings ? heading : 0,
                columns,
            }),
        [groups, height, row, heading, headings, columns]
    );

    const pages = Math.max(1, sheets.length);

    const page = Math.min(stored.key === resetKey ? stored.page : 0, pages - 1);

    return {
        metrics: { row, heading, columns },
        rows: sheets[page] ?? [],
        page,
        pages,
        setPage: (next: number) => setStored({ key: resetKey, page: next }),
    };
}
