'use client';

import { useReducer, useState } from 'react';

import {
    type DeckDraft,
    deckDraftReducer,
    sameDraft,
} from '@/lib/utils/show/deck-draft';
import type { SlideDeck } from '@/types/media/show';

const versionOf = ({ title, slides, updatedAt }: SlideDeck) => ({
    draft: { title, slides } as DeckDraft,
    updatedAt,
});

/** The edited draft over the last saved version; a clean draft follows the server. */
export function useDeckDraft(server: SlideDeck) {
    const [saved, setSaved] = useState(() => versionOf(server));

    const [draft, dispatch] = useReducer(deckDraftReducer, saved.draft);

    const dirty = !sameDraft(draft, saved.draft);

    const [revision, setRevision] = useState(0);

    const [epoch, setEpoch] = useState(0);

    const rebase = (fresh: SlideDeck) => {
        const next = versionOf(fresh);

        setSaved(next);

        return next.draft;
    };

    const adopt = (fresh: SlideDeck) => {
        const next = rebase(fresh);

        setRevision((r) => r + 1);
        setEpoch((n) => n + 1);
        dispatch({ type: 'reset', draft: next });
    };

    const settle = (fresh: SlideDeck, sent: DeckDraft) => {
        const next = rebase(fresh);

        setRevision((r) => r + 1);
        dispatch({ type: 'saved', sent, saved: next });
    };

    if (server.updatedAt !== saved.updatedAt && !dirty) adopt(server);

    return {
        saved,
        draft,
        dispatch,
        dirty,
        revision,
        epoch,
        versions: { rebase, adopt, settle },
    };
}
