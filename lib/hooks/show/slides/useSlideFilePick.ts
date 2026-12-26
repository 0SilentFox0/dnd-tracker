'use client';

import type { ChangeEvent } from 'react';
import { useTranslations } from 'next-intl';

import { MAX_SLIDES_PER_DECK } from '@/lib/constants/media/show';
import { useNotify } from '@/lib/hooks/common';
import type { useDeckEditor } from '@/lib/hooks/show/deck-editor/useDeckEditor';
import { takeWithinLimit } from '@/lib/utils/show/deck-files';

/** Handlers of the file inputs; the value is cleared so the same file can be picked again. */
export function useSlideFilePick(
    upload: Pick<ReturnType<typeof useDeckEditor>['upload'], 'addFiles' | 'addPuzzle'>,
    count: number
) {
    const t = useTranslations('show');

    const notify = useNotify();

    const take = ({ target }: ChangeEvent<HTMLInputElement>) => {
        const picked = [...(target.files ?? [])];

        target.value = '';

        return picked;
    };

    const onImages = (e: ChangeEvent<HTMLInputElement>) => {
        const picked = take(e);

        const { files, cut } = takeWithinLimit(
            picked,
            count,
            MAX_SLIDES_PER_DECK
        );

        if (cut)
            void notify(
                t('addSlides.partial', {
                    added: files.length,
                    picked: picked.length,
                    max: MAX_SLIDES_PER_DECK,
                })
            );

        if (files.length) void upload.addFiles(files);
    };

    const onPuzzle = (e: ChangeEvent<HTMLInputElement>) => {
        const [file] = take(e);

        if (file)
            upload
                .addPuzzle(file)
                .catch(
                    () =>
                        void notify(t('puzzle.addFailed', { name: file.name }))
                );
    };

    return { onImages, onPuzzle };
}
