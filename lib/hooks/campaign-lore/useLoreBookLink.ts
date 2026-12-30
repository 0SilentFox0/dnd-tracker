'use client';

import type { MouseEvent } from 'react';

import { useNavigateFresh } from '@/lib/hooks/common';
import type { DraftState } from '@/lib/hooks/common/save/useVersionedDraft';

/** The link to the book players see; the book is read on the server, so the text lands first. */
export function useLoreBookLink(
    campaignId: string,
    state: DraftState,
    flush: () => Promise<boolean>
) {
    const navigate = useNavigateFresh();

    const href = `/campaigns/${campaignId}/rules#book-lore`;

    const onClick = (e: MouseEvent) => {
        if (state === 'saved' || state === 'conflict') return;

        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;

        e.preventDefault();
        void flush().then((saved) => {
            if (saved) navigate(href);
        });
    };

    return { href, onClick };
}
