'use client';

import { type Dispatch, useCallback } from 'react';
import { useTranslations } from 'next-intl';

import { puzzleImage, useSlideImages } from './useSlideImages';

import { useNotify } from '@/lib/hooks/common';
import { useSlideUpload } from '@/lib/hooks/show/slides/useSlideUpload';
import { randomPuzzleSeed } from '@/lib/utils/puzzle/generate';
import { type DeckDraftAction, newSlideId } from '@/lib/utils/show/deck-draft';
import type { Slide } from '@/types/media/show';

export function useDeckUploads(
    campaignId: string,
    slides: Slide[],
    dispatch: Dispatch<DeckDraftAction>
) {
    const t = useTranslations('show');

    const notify = useNotify();

    const { upload, progress } = useSlideUpload(campaignId, notify);

    const { refused, replaceImage, uploadOverlay } = useSlideImages(
        slides,
        dispatch,
        upload
    );

    const addFiles = useCallback(
        async (files: File[]) =>
            dispatch({ type: 'add', slides: await upload(files) }),
        [upload, dispatch]
    );

    const addPuzzle = useCallback(
        async (file: File) => {
            if (refused(file)) return;

            const image = await puzzleImage(file);

            const [slide] = await upload([file]);

            if (!slide) return;

            const puzzle = {
                cut: 'classic' as const,
                count: 24 as const,
                seed: randomPuzzleSeed(),
                ...image,
            };

            dispatch({
                type: 'add',
                slides: [{ ...slide, kind: 'puzzle', puzzle }],
            });
        },
        [upload, refused, dispatch]
    );

    const addUrl = useCallback(
        (url: string) =>
            dispatch({
                type: 'add',
                slides: [{ id: newSlideId(), imageUrl: url.trim() }],
            }),
        [dispatch]
    );

    const addText = useCallback(() => {
        const id = newSlideId();

        dispatch({
            type: 'add',
            slides: [{ id, kind: 'text', text: t('textSlide.seed') }],
        });

        return id;
    }, [t, dispatch]);

    return {
        addFiles,
        addUrl,
        addPuzzle,
        addText,
        replaceImage,
        uploadOverlay,
        progress,
    };
}
