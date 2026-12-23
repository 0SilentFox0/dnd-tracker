'use client';

import { type Dispatch, useCallback } from 'react';
import { useTranslations } from 'next-intl';

import type { useSlideUpload } from '../useSlideUpload';

import { SLIDE_MAX_EDGE_PX } from '@/lib/constants/show';
import { useNotify } from '@/lib/hooks/common';
import { imageSizeOf, loadImage } from '@/lib/utils/common/image-decode';
import { fitWithin } from '@/lib/utils/common/image-resize';
import type { DeckDraftAction } from '@/lib/utils/show/deck-draft';
import { isUnsupportedSlideFile } from '@/lib/utils/show/deck-files';
import type { Slide } from '@/types/show';

const sizeOf = (source: File | string) =>
    typeof source === 'string'
        ? loadImage(source).then((img) => ({
              width: img.naturalWidth,
              height: img.naturalHeight,
          }))
        : imageSizeOf(source);

/** The size the uploaded picture will have: the pieces are cut against it. */
export async function puzzleImage(source: File | string) {
    const size = await sizeOf(source);

    const { width, height } = fitWithin(
        size.width,
        size.height,
        SLIDE_MAX_EDGE_PX
    );

    return { imageWidth: width, imageHeight: height };
}

/** Images of the slides already in the deck: the main one and the overlays. */
export function useSlideImages(
    slides: Slide[],
    dispatch: Dispatch<DeckDraftAction>,
    upload: ReturnType<typeof useSlideUpload>['upload']
) {
    const t = useTranslations('show');

    const notify = useNotify();

    const refused = useCallback(
        (file: File) => {
            const bad = isUnsupportedSlideFile(file);

            if (bad)
                void notify(t('errors.unsupportedFormat', { name: file.name }));

            return bad;
        },
        [notify, t]
    );

    const uploadOverlay = useCallback(
        async (file: File) => {
            if (refused(file)) return null;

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
        [upload, refused, notify, t]
    );

    const replaceImage = useCallback(
        async (id: string, source: File | string) => {
            const current = slides.find((s) => s.id === id);

            if (!current) return;

            const imageUrl =
                typeof source === 'string'
                    ? source.trim()
                    : (await upload([source]))[0]?.imageUrl;

            if (!imageUrl) return;

            let { puzzle } = current;

            if (puzzle)
                try {
                    puzzle = {
                        ...puzzle,
                        ...(await puzzleImage(
                            typeof source === 'string' ? imageUrl : source
                        )),
                    };
                } catch {
                    void notify(t('errors.action'));

                    return;
                }

            dispatch({
                type: 'update',
                id,
                patch: { imageUrl, ...(puzzle && { puzzle }) },
            });
        },
        [slides, upload, notify, t, dispatch]
    );

    return { refused, replaceImage, uploadOverlay };
}
