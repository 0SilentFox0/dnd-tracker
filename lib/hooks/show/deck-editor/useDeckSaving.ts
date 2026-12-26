'use client';

import { useTranslations } from 'next-intl';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { showKeys } from '../keys';
import type { useDeckDraft } from './useDeckDraft';

import { getDeck, saveDeck } from '@/lib/api/decks';
import { useDocumentSave, useNotify } from '@/lib/hooks/common';
import { errorMessage } from '@/lib/utils/common/error-message';
import { type DeckDraft, sameDraft } from '@/lib/utils/show/deck-draft';
import type { SlideDeck } from '@/types/media/show';

export function useDeckSaving(
    campaignId: string,
    deckId: string,
    {
        draft,
        saved,
        versions: { rebase, adopt, settle },
    }: Pick<ReturnType<typeof useDeckDraft>, 'draft' | 'saved' | 'versions'>
) {
    const t = useTranslations('show');

    const queryClient = useQueryClient();

    const notify = useNotify();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: ({
            sent,
            expectedUpdatedAt,
        }: {
            sent: DeckDraft;
            expectedUpdatedAt: string;
        }) => saveDeck(campaignId, deckId, { ...sent, expectedUpdatedAt }),
    });

    const write = useDocumentSave<DeckDraft, SlideDeck>({
        send: (sent, expectedUpdatedAt) =>
            mutateAsync({ sent, expectedUpdatedAt }),
        read: () =>
            queryClient.fetchQuery({
                queryKey: showKeys.deck(campaignId, deckId),
                queryFn: () => getDeck(campaignId, deckId),
                staleTime: 0,
            }),
        versionOf: (deck) => deck?.updatedAt ?? '',
        holds: sameDraft,
        accept: (fresh, sent) => {
            settle(fresh, sent);
            queryClient.setQueryData(showKeys.deck(campaignId, deckId), fresh);
            void queryClient.invalidateQueries({
                queryKey: showKeys.decks(campaignId),
            });
        },
        untouched: (sent) => sameDraft(sent, saved.draft),
        question: () => ({ title: t('conflict.title') }),
        theirs: (fresh) => {
            if (!fresh) return;

            if (!sameDraft(draft, saved.draft))
                void notify(t('conflict.discarded'));

            adopt(fresh);
        },
        mine: (fresh, sent) => {
            if (fresh) rebase(fresh);

            return sent;
        },
        failed: (e) => void notify(errorMessage(e, t('errors.save'))),
    });

    const save = (): Promise<boolean> => write(draft, saved.updatedAt);

    return { save, saving: isPending };
}
