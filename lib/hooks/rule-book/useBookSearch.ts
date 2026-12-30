'use client';

import { useMemo, useState } from 'react';

import { searchBook } from '@/lib/utils/rule-book/search';
import type { BookSectionView } from '@/types/rule-book';

/** Lives in the search field: a letter must not redraw the book */
export function useBookSearch(sections: BookSectionView[]) {
    const [query, setQuery] = useState('');

    const hits = useMemo(() => searchBook(sections, query), [sections, query]);

    return { query, setQuery, hits };
}
