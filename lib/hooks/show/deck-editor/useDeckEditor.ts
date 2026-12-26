'use client';

import { useMemo } from 'react';

import { useDeckDraft } from './useDeckDraft';
import { useDeckSaving } from './useDeckSaving';
import { useDeckUploads } from './useDeckUploads';

import { DECK_BYTES_MAX } from '@/lib/constants/media/show';
import { useUnsavedChangesGuard } from '@/lib/hooks/common';
import { useDeck } from '@/lib/hooks/show/useDecks';
import { deckBytes } from '@/lib/utils/show/layers/budget';
import type { SlideDeck } from '@/types/media/show';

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
