'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';

/** The `?q=` of the help page: typing rewrites the URL, a navigation to another `?q=` rewrites the field */
export function useHelpQuery(initialQuery: string) {
    const urlQuery = useSearchParams().get('q') ?? '';

    const [state, setState] = useState({
        query: initialQuery,
        url: initialQuery,
        written: initialQuery,
    });

    if (urlQuery !== state.url)
        setState({
            url: urlQuery,
            written: urlQuery,
            query: urlQuery === state.written ? state.query : urlQuery,
        });

    const set = (next: string) => {
        setState((prev) => ({ ...prev, query: next, written: next }));

        const { pathname } = window.location;

        window.history.replaceState(
            null,
            '',
            next ? `${pathname}?q=${encodeURIComponent(next)}` : pathname
        );
    };

    return { query: state.query, set };
}
