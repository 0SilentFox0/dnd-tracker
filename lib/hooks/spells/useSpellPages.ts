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
        /** The book first opens at the page of this spell */
        openAt?: string | null;
    }
) {
    const { room, wide, headings = true, resetKey = '' } = opts;

    const [stored, setStored] = useState<{ key: string; page: number | null }>({
        key: resetKey,
        page: null,
    });

    const [openAt] = useState(opts.openAt);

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

    const opened = () =>
        Math.max(
            0,
            sheets.findIndex((sheet) =>
                sheet.some((r) => r.kind === 'spell' && r.spell.id === openAt)
            )
        );

    const page = Math.min(
        stored.key === resetKey ? (stored.page ?? opened()) : 0,
        pages - 1
    );

    return {
        metrics: { row, heading, columns },
        rows: sheets[page] ?? [],
        page,
        pages,
        setPage: (next: number) => setStored({ key: resetKey, page: next }),
    };
}
