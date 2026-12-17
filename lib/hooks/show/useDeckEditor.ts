'use client';

import { useCallback, useMemo, useReducer, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { showKeys } from './keys';
import { useDeck } from './useDecks';
import { useSlideUpload } from './useSlideUpload';

import { ApiError } from '@/lib/api/client';
import { getDeck, saveDeck } from '@/lib/api/decks';
import { DECK_BYTES_MAX, SLIDE_MAX_EDGE_PX } from '@/lib/constants/show';
import {
    useConfirm,
    useNotify,
    useUnsavedChangesGuard,
} from '@/lib/hooks/common';
import { errorMessage } from '@/lib/utils/common/error-message';
import { imageSizeOf, loadImage } from '@/lib/utils/common/image-decode';
import { fitWithin } from '@/lib/utils/common/image-resize';
import { randomPuzzleSeed } from '@/lib/utils/puzzle/generate';
import {
    type DeckDraft,
    deckDraftReducer,
    newSlideId,
    sameDraft,
} from '@/lib/utils/show/deck-draft';
import { isUnsupportedSlideFile } from '@/lib/utils/show/deck-files';
import { deckBytes } from '@/lib/utils/show/layers/budget';
import type { SlideDeck } from '@/types/show';

const draftOf = (deck: SlideDeck): DeckDraft => ({
    title: deck.title,
    slides: deck.slides,
});

const isConflict = (e: unknown) => e instanceof ApiError && e.status === 409;

export function useDeckEditor(campaignId: string, deck: SlideDeck) {
    const t = useTranslations('show');

    const queryClient = useQueryClient();

    const notify = useNotify();

    const confirm = useConfirm();

    const { data: server = deck } = useDeck(campaignId, deck.id, {
        initial: deck,
    });

    const [saved, setSaved] = useState(() => ({
        draft: draftOf(server),
        updatedAt: server.updatedAt,
    }));

    const [draft, dispatch] = useReducer(deckDraftReducer, saved.draft);

    const dirty = !sameDraft(draft, saved.draft);

    const deckTooLarge = useMemo(
        () => deckBytes(draft) > DECK_BYTES_MAX,
        [draft]
    );

    const [revision, setRevision] = useState(0);

    const [epoch, setEpoch] = useState(0);

    const adopt = (fresh: SlideDeck) => {
        const next = { draft: draftOf(fresh), updatedAt: fresh.updatedAt };

        setSaved(next);
        setRevision((r) => r + 1);
        setEpoch((n) => n + 1);
        dispatch({ type: 'reset', draft: next.draft });
    };

    const { upload, progress } = useSlideUpload(campaignId, notify);

    const mutation = useMutation({
        mutationFn: ({
            sent,
            expectedUpdatedAt,
        }: {
            sent: DeckDraft;
            expectedUpdatedAt: string;
        }) => saveDeck(campaignId, deck.id, { ...sent, expectedUpdatedAt }),
        onSuccess: (fresh, { sent }) => {
            setSaved({ draft: draftOf(fresh), updatedAt: fresh.updatedAt });
            setRevision((r) => r + 1);
            dispatch({ type: 'saved', sent, saved: draftOf(fresh) });
            queryClient.setQueryData(showKeys.deck(campaignId, deck.id), fresh);
            void queryClient.invalidateQueries({
                queryKey: showKeys.decks(campaignId),
            });
        },
    });

    if (server.updatedAt !== saved.updatedAt && !dirty) adopt(server);

    useUnsavedChangesGuard(dirty);

    const addFiles = useCallback(
        async (files: File[]) =>
            dispatch({ type: 'add', slides: await upload(files) }),
        [upload]
    );

    const addPuzzle = useCallback(
        async (file: File) => {
            if (isUnsupportedSlideFile(file)) {
                notify(
                    t('errors.unsupportedFormat', { name: file.name })
                );

                return;
            }

            const size = await imageSizeOf(file);

            const { width, height } = fitWithin(
                size.width,
                size.height,
                SLIDE_MAX_EDGE_PX
            );

            const [slide] = await upload([file]);

            if (slide)
                dispatch({
                    type: 'add',
                    slides: [
                        {
                            ...slide,
                            kind: 'puzzle',
                            puzzle: {
                                cut: 'classic',
                                count: 24,
                                seed: randomPuzzleSeed(),
                                imageWidth: width,
                                imageHeight: height,
                            },
                        },
                    ],
                });
        },
        [upload, notify, t]
    );

    const addUrl = useCallback(
        (url: string) =>
            dispatch({
                type: 'add',
                slides: [{ id: newSlideId(), imageUrl: url.trim() }],
            }),
        []
    );

    const uploadOverlay = useCallback(
        async (file: File) => {
            if (isUnsupportedSlideFile(file)) {
                notify(t('errors.unsupportedFormat', { name: file.name }));

                return null;
            }

            try {
                const { width, height } = await imageSizeOf(file);

                const [slide] = await upload([file]);

                return slide?.imageUrl
                    ? { url: slide.imageUrl, aspect: width / height }
                    : null;
            } catch {
                void notify(t('errors.action'));

                return null;
            }
        },
        [upload, notify, t]
    );

    const addText = useCallback(() => {
        const id = newSlideId();

        dispatch({
            type: 'add',
            slides: [{ id, kind: 'text', text: t('textSlide.seed') }],
        });

        return id;
    }, [t]);

    const replaceImage = useCallback(
        async (id: string, source: File | string) => {
            const current = draft.slides.find((s) => s.id === id);

            if (!current) return;

            const imageUrl =
                typeof source === 'string'
                    ? source.trim()
                    : (await upload([source]))[0]?.imageUrl;

            if (!imageUrl) return;

            let puzzle = current.puzzle;

            if (puzzle) {
                let size: { width: number; height: number };

                try {
                    size =
                        typeof source === 'string'
                            ? await loadImage(imageUrl).then((img) => ({
                                  width: img.naturalWidth,
                                  height: img.naturalHeight,
                              }))
                            : await imageSizeOf(source);
                } catch {
                    void notify(t('errors.action'));

                    return;
                }

                const fit = fitWithin(
                    size.width,
                    size.height,
                    SLIDE_MAX_EDGE_PX
                );

                puzzle = {
                    ...puzzle,
                    imageWidth: fit.width,
                    imageHeight: fit.height,
                };
            }

            dispatch({
                type: 'update',
                id,
                patch: { imageUrl, ...(puzzle && { puzzle }) },
            });
        },
        [draft.slides, upload, notify, t]
    );

    const fail = (e: unknown) => {
        void notify(errorMessage(e, t('errors.save')));

        return false;
    };

    const resolveConflict = async (sent: DeckDraft): Promise<boolean> => {
        const fresh = await queryClient.fetchQuery({
            queryKey: showKeys.deck(campaignId, deck.id),
            queryFn: () => getDeck(campaignId, deck.id),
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
        setSaved({ draft: draftOf(fresh), updatedAt: fresh.updatedAt });
        await mutation.mutateAsync({
            sent,
            expectedUpdatedAt: fresh.updatedAt,
        });

        return true;
    };

    const save = async (): Promise<boolean> => {
        const sent = draft;

        try {
            await mutation.mutateAsync({
                sent,
                expectedUpdatedAt: saved.updatedAt,
            });

            return true;
        } catch (e) {
            return isConflict(e) ? resolveConflict(sent).catch(fail) : fail(e);
        }
    };

    return {
        draft,
        dispatch,
        dirty,
        revision,
        epoch,
        deckTooLarge,
        save,
        saving: mutation.isPending,
        upload: {
            addFiles,
            addUrl,
            addPuzzle,
            addText,
            replaceImage,
            uploadOverlay,
            progress,
        },
    };
}
