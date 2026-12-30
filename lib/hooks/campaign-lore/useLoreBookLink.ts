'use client';

import type { MouseEvent } from 'react';

import { useNavigateFresh } from '@/lib/hooks/common';
import type { DraftState } from '@/lib/hooks/common/save/useVersionedDraft';
import { addressOf } from '@/lib/utils/rule-book/address';

/** The link to the book players see; the book is read on the server, so the text lands first. */
export function useLoreBookLink(
    campaignId: string,
    state: DraftState,
    flush: () => Promise<boolean>,
    /** Left out when players do not get the open chapter */
    chapterId?: string
) {
    const navigate = useNavigateFresh();

    const href = `/campaigns/${campaignId}/rules?view=player${addressOf('lore', chapterId)}`;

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
