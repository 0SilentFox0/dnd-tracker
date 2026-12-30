'use client';

import { useRef } from 'react';

import { useBookKeys } from '@/lib/hooks/common/input/useBookKeys';
import { usePageTurn } from '@/lib/hooks/common/usePageTurn';
import { ALL_SCHOOLS } from '@/lib/hooks/spells/list/useSchoolFilter';
import type { BookSpell } from '@/types/content/spells';

interface Paged {
    page: number;
    pages: number;
    setPage: (page: number) => void;
}

/**
 * What turns the spell book. Forward goes through the rest of the picked spell first and then
 * through the list; back goes the same way in reverse.
 */
export function useSpellBookTurns({
    list,
    detail,
    level,
    school,
    pick,
    layout,
    turnMs,
}: {
    list: Paged;
    detail: Paged;
    level: { current: number; set: (level: number) => void };
    school: {
        current: string;
        all: { name: string }[];
        set: (name: string) => void;
    };
    pick: (spell: BookSpell) => void;
    layout: { wide: boolean; showDetail: boolean; back?: () => void };
    turnMs?: number;
}) {
    const { wide, showDetail } = layout;

    const rootRef = useRef<HTMLDivElement | null>(null);

    const { bookRef, turn } = usePageTurn({ ms: turnMs });

    const detailShown = wide || showDetail;

    const listShown = wide || !showDetail;

    const step = (paged: Paged, by: 1 | -1) => () =>
        turn(by > 0 ? 'forward' : 'back', () => paged.setPage(paged.page + by));

    const leave = layout.back;

    const forward =
        detailShown && detail.page < detail.pages - 1
            ? step(detail, 1)
            : listShown && list.page < list.pages - 1
              ? step(list, 1)
              : undefined;

    const back =
        detailShown && detail.page > 0
            ? step(detail, -1)
            : listShown && list.page > 0
              ? step(list, -1)
              : !listShown && leave
                ? () => turn('back', leave)
                : undefined;

    const rewind = () => {
        list.setPage(0);
        detail.setPage(0);
    };

    const toLevel = (next: number) => {
        if (next === level.current) return level.set(next);

        turn(next > level.current ? 'forward' : 'back', () => {
            rewind();
            level.set(next);
        });
    };

    // one page: the spell covers the list that the school is about
    const toList = listShown
        ? undefined
        : (leave ?? (() => level.set(level.current)));

    const toSchool = (next: string) => {
        if (next === school.current) {
            if (toList) turn('back', toList);

            return;
        }

        const names = [ALL_SCHOOLS, ...school.all.map((s) => s.name)];

        turn(
            names.indexOf(next) > names.indexOf(school.current)
                ? 'forward'
                : 'back',
            () => {
                rewind();
                school.set(next);
                toList?.();
            }
        );
    };

    const toSpell = (spell: BookSpell) => {
        const open = () => {
            detail.setPage(0);
            pick(spell);
        };

        // on the spread only the facing page changes, a turn for every spell would be in the way
        if (wide) open();
        else turn('forward', open);
    };

    useBookKeys({ back, forward }, rootRef);

    return {
        rootRef,
        bookRef,
        back,
        forward,
        leave: leave && (() => turn('back', leave)),
        toLevel,
        toSchool,
        toSpell,
    };
}
