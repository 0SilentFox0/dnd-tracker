'use client';

import { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { showKeys } from '../keys';
import type { useDeckDraft } from './useDeckDraft';

import { getDeck, saveDeck } from '@/lib/api/decks';
import { isConflict, useConflictChoice, useManualSave, useNotify } from '@/lib/hooks/common';
import { errorMessage } from '@/lib/utils/common/error-message';
import { type DeckDraft, sameDraft } from '@/lib/utils/show/deck-draft';
import type { SlideDeck } from '@/types/show';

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

    const choose = useConflictChoice();

    const writes = useManualSave({});

    // the version the next request expects: ahead of `saved` between an answer and the render after it
    const base = useRef(saved.updatedAt);

    const open = useRef(true);

    useEffect(() => {
        open.current = true;

        return () => {
            open.current = false;
        };
    }, []);

    const { mutateAsync, isPending } = useMutation({
        mutationFn: ({
            sent,
            expectedUpdatedAt,
        }: {
            sent: DeckDraft;
            expectedUpdatedAt: string;
        }) => saveDeck(campaignId, deckId, { ...sent, expectedUpdatedAt }),
    });

    const fetchStored = () =>
        queryClient.fetchQuery({
            queryKey: showKeys.deck(campaignId, deckId),
            queryFn: () => getDeck(campaignId, deckId),
            staleTime: 0,
        });

    // read once after a 409: the conflict window shows the same answer the lost-save check looked at
    const seen = useRef<SlideDeck | null>(null);

    const write = (sent: DeckDraft) =>
        writes.save<SlideDeck>({
            send: () => {
                seen.current = null;

                return mutateAsync({ sent, expectedUpdatedAt: base.current });
            },
            landed: async () => {
                seen.current = await fetchStored();

                return sameDraft(seen.current, sent) ? seen.current : null;
            },
            accept: (fresh) => {
                base.current = fresh.updatedAt;
                settle(fresh, sent);
                queryClient.setQueryData(showKeys.deck(campaignId, deckId), fresh);
                void queryClient.invalidateQueries({
                    queryKey: showKeys.decks(campaignId),
                });

                return {};
            },
        });

    const fail = (e: unknown) => {
        void notify(errorMessage(e, t('errors.save')));

        return false;
    };

    const resolveConflict = async (sent: DeckDraft, error: unknown): Promise<boolean> => {
        const fresh = seen.current ?? (await fetchStored());

        if (sameDraft(sent, saved.draft)) {
            adopt(fresh);

            return true;
        }

        if (!open.current) return fail(error);

        const choice = await choose({
            title: t('conflict.title'),
            confirmLabel: t('conflict.confirm'),
            cancelLabel: t('conflict.cancel'),
        });

        if (choice === 'theirs') {
            adopt(fresh);
            void notify(t('conflict.discarded'));
        }

        if (choice !== 'mine') return false;

        // base is the fresh version: if the retry fails for a non-409 reason, the next save does not hit a conflict again
        rebase(fresh);
        base.current = fresh.updatedAt;
        writes.rebase({});
        await write(sent);

        return true;
    };

    const save = async (): Promise<boolean> => {
        base.current = saved.updatedAt;

        try {
            await write(draft);

            return true;
        } catch (e) {
            return isConflict(e) ? resolveConflict(draft, e).catch(fail) : fail(e);
        }
    };

    return { save, saving: isPending };
}
