'use client';

import { useMemo, useState } from 'react';

import {
    paginateSpells,
    SPELL_ROW,
    type SpellSchoolGroup,
} from '@/lib/utils/spells/book-pages';

export function useSpellPages(
    groups: SpellSchoolGroup[],
    opts: {
        height: number;
        wide: boolean;
        /** Default: true */
        headings?: boolean;
        /** The page is kept while it stays the same */
        resetKey?: string;
    }
) {
    const { height, wide, headings = true, resetKey = '' } = opts;

    const [stored, setStored] = useState({ key: resetKey, page: 0 });

    const sheets = useMemo(
        () =>
            paginateSpells(groups, {
                height,
                row: wide ? SPELL_ROW.wide : SPELL_ROW.narrow,
                heading: headings ? SPELL_ROW.school : 0,
            }),
        [groups, height, wide, headings]
    );

    const pages = Math.max(1, sheets.length);

    const page = Math.min(stored.key === resetKey ? stored.page : 0, pages - 1);

    return {
        rows: sheets[page] ?? [],
        page,
        pages,
        setPage: (next: number) => setStored({ key: resetKey, page: next }),
    };
}
