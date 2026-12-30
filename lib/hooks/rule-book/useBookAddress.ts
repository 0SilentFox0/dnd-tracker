import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';

import { addressOf, placeOfAddress } from '@/lib/utils/rule-book/address';
import type { BookSectionId, BookSectionView } from '@/types/rule-book';

const noChanges = () => () => {};

/** The hash the book was opened with */
export function useOpeningHash() {
    return useSyncExternalStore(
        noChanges,
        () => window.location.hash,
        () => ''
    );
}

/** Keeps the address at the open place and follows links to other places */
export function useBookAddress(
    sections: BookSectionView[],
    place: { section: BookSectionId; chapter?: string; moved: boolean },
    open: (section: BookSectionId, block: number) => void
) {
    const { section, chapter, moved } = place;

    // a reload returns to the same chapter; no new history entries
    useEffect(() => {
        const address = addressOf(section, chapter);

        // most turns stay in one place, and Safari limits replaceState calls
        if (moved && window.location.hash !== address)
            window.history.replaceState(null, '', address);
    }, [moved, section, chapter]);

    const latest = useRef(open);

    useLayoutEffect(() => {
        latest.current = open;
    });

    useEffect(() => {
        const onHash = () => {
            const to = placeOfAddress(sections, window.location.hash);

            if (to) latest.current(to.section, to.block);
        };

        window.addEventListener('hashchange', onHash);

        return () => window.removeEventListener('hashchange', onHash);
    }, [sections]);
}
