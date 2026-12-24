'use client';

import { useMemo } from 'react';

import { useDeckDraft } from './deck-editor/useDeckDraft';
import { useDeckSaving } from './deck-editor/useDeckSaving';
import { useDeckUploads } from './deck-editor/useDeckUploads';
import { useDeck } from './useDecks';

import { DECK_BYTES_MAX } from '@/lib/constants/show';
import { useUnsavedChangesGuard } from '@/lib/hooks/common';
import { deckBytes } from '@/lib/utils/show/layers/budget';
import type { SlideDeck } from '@/types/show';

export function useDeckEditor(campaignId: string, deck: SlideDeck) {
    const { data: server = deck } = useDeck(campaignId, deck.id, {
        initial: deck,
    });

    const { saved, versions, ...edited } = useDeckDraft(server);

    const { draft, dispatch, dirty } = edited;

    const deckTooLarge = useMemo(
        () => deckBytes(draft) > DECK_BYTES_MAX,
        [draft]
    );

    const upload = useDeckUploads(campaignId, draft.slides, dispatch);

    const { save, saving } = useDeckSaving(campaignId, deck.id, {
        draft,
        saved,
        versions,
    });

    useUnsavedChangesGuard(dirty);

    return { ...edited, deckTooLarge, save, saving, upload };
}
