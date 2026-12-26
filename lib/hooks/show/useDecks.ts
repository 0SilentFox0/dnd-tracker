'use client';

import { useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { showKeys } from './keys';

import {
    createDeck,
    deleteDeck,
    getDeck,
    getDecks,
    setDeckScene,
} from '@/lib/api/decks';
import { useNotify } from '@/lib/hooks/common';
import { errorMessage } from '@/lib/utils/common/error-message';
import type { SlideDeck, SlideDeckSummary } from '@/types/media/show';

const STALE_MS = 30_000;

export function useDecks(
    campaignId: string,
    options: {
        initial?: SlideDeckSummary[];
        enabled?: boolean;
        refetchOnMount?: boolean;
    } = {}
) {
    return useQuery<SlideDeckSummary[]>({
        queryKey: showKeys.decks(campaignId),
        queryFn: () => getDecks(campaignId),
        enabled: options.enabled ?? true,
        staleTime: STALE_MS,
        refetchOnMount: options.refetchOnMount ?? true,
        initialData: options.initial,
    });
}

export function useDeck(
    campaignId: string,
    deckId: string | null,
    options: {
        initial?: SlideDeck;
        enabled?: boolean;
        refetchOnMount?: boolean;
    } = {}
) {
    return useQuery<SlideDeck>({
        queryKey: showKeys.deck(campaignId, deckId ?? ''),
        queryFn: () => getDeck(campaignId, deckId as string),
        enabled: !!deckId && (options.enabled ?? true),
        staleTime: STALE_MS,
        refetchOnMount: options.refetchOnMount ?? true,
        initialData: options.initial,
    });
}

export function useDeckMutations(campaignId: string) {
    const t = useTranslations('show');

    const queryClient = useQueryClient();

    const notify = useNotify();

    const invalidate = () =>
        queryClient.invalidateQueries({ queryKey: showKeys.decks(campaignId) });

    const onError = (error: unknown) =>
        void notify(errorMessage(error, t('errors.action')));

    const create = useMutation({
        mutationFn: (title: string) => createDeck(campaignId, { title }),
        onSuccess: invalidate,
        onError,
    });

    const remove = useMutation({
        mutationFn: (deckId: string) => deleteDeck(campaignId, deckId),
        onSuccess: invalidate,
        onError,
    });

    return {
        create: (title: string) => create.mutateAsync(title).catch(() => null),
        remove: (deckId: string) =>
            remove.mutateAsync(deckId).then(
                () => true,
                () => false
            ),
        pending: create.isPending || remove.isPending,
    };
}

export function useDeckScene(campaignId: string, deckId: string) {
    const t = useTranslations('show');

    const queryClient = useQueryClient();

    const notify = useNotify();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: (scenarioPageId: string | null) =>
            setDeckScene(campaignId, deckId, { scenarioPageId }),
        onSuccess: (deck) => {
            queryClient.setQueryData(showKeys.deck(campaignId, deckId), deck);
            void queryClient.invalidateQueries({
                queryKey: showKeys.decks(campaignId),
            });
        },
        onError: (error) =>
            void notify(errorMessage(error, t('errors.bindScene'))),
    });

    return {
        set: (scenarioPageId: string | null) =>
            mutateAsync(scenarioPageId).then(
                () => undefined,
                () => undefined
            ),
        pending: isPending,
    };
}
