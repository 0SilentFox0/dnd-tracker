'use client';

import { type RefObject, useEffect, useState } from 'react';

import { findRanges } from '@/lib/utils/common/book/find-ranges';

const NAME = 'book-found';

/** The pages of a new section are measured and drawn again first */
const SETTLE_MS = 80;

const SHOWN_MS = 2000;

/** Softly marks a word on the open pages for a moment, without touching the DOM */
export function useFoundWord(bookRef: RefObject<HTMLElement | null>) {
    const [found, setFound] = useState<{ word: string } | null>(null);

    useEffect(() => {
        if (!found || typeof Highlight === 'undefined') return;

        const mark = setTimeout(() => {
            const pages = bookRef.current?.querySelectorAll(
                ':scope > [data-book-page] .book-column'
            );

            const ranges = Array.from(pages ?? []).flatMap((page) =>
                findRanges(page, found.word)
            );

            CSS.highlights.set(NAME, new Highlight(...ranges));
        }, SETTLE_MS);

        const clear = setTimeout(() => setFound(null), SETTLE_MS + SHOWN_MS);

        return () => {
            clearTimeout(mark);
            clearTimeout(clear);
            CSS.highlights.delete(NAME);
        };
    }, [found, bookRef]);

    return (word: string) => setFound({ word });
}
