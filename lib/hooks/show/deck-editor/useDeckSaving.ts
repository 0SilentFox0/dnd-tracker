'use client';

import { useTranslations } from 'next-intl';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { showKeys } from '../keys';
import type { useDeckDraft } from './useDeckDraft';

import { ApiError } from '@/lib/api/client';
import { getDeck, saveDeck } from '@/lib/api/decks';
import { useConfirm, useNotify } from '@/lib/hooks/common';
import { errorMessage } from '@/lib/utils/common/error-message';
import { type DeckDraft, sameDraft } from '@/lib/utils/show/deck-draft';

const isConflict = (e: unknown) => e instanceof ApiError && e.status === 409;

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

    const confirm = useConfirm();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: ({
            sent,
            expectedUpdatedAt,
        }: {
            sent: DeckDraft;
            expectedUpdatedAt: string;
        }) => saveDeck(campaignId, deckId, { ...sent, expectedUpdatedAt }),
        onSuccess: (fresh, { sent }) => {
            settle(fresh, sent);
            queryClient.setQueryData(showKeys.deck(campaignId, deckId), fresh);
            void queryClient.invalidateQueries({
                queryKey: showKeys.decks(campaignId),
            });
        },
    });

    const fail = (e: unknown) => {
        void notify(errorMessage(e, t('errors.save')));

        return false;
    };

    const resolveConflict = async (sent: DeckDraft): Promise<boolean> => {
        const fresh = await queryClient.fetchQuery({
            queryKey: showKeys.deck(campaignId, deckId),
            queryFn: () => getDeck(campaignId, deckId),
            staleTime: 0,
        });

        if (sameDraft(sent, saved.draft)) {
            adopt(fresh);

            return true;
        }

        if (
            !(await confirm({
                title: t('conflict.title'),
                confirmLabel: t('conflict.confirm'),
                cancelLabel: t('conflict.cancel'),
            }))
        ) {
            adopt(fresh);
            void notify(t('conflict.discarded'));

            return false;
        }

        // base is the fresh version: if the retry fails for a non-409 reason, the next save does not hit a conflict again
        rebase(fresh);
        await mutateAsync({ sent, expectedUpdatedAt: fresh.updatedAt });

        return true;
    };

    const save = async (): Promise<boolean> => {
        try {
            await mutateAsync({
                sent: draft,
                expectedUpdatedAt: saved.updatedAt,
            });

            return true;
        } catch (e) {
            return isConflict(e) ? resolveConflict(draft).catch(fail) : fail(e);
        }
    };

    return { save, saving: isPending };
}
