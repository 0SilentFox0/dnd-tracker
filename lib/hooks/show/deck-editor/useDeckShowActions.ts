'use client';

import { useMemo } from 'react';

import type { useDeckEditor } from './useDeckEditor';

import type { ShowControl } from '@/lib/hooks/show/playback/useShowControl';
import type { ShowSnapshot, SlideDeck } from '@/types/media/show';

/** Starting the show from the deck and the slide menu entries that need the draft or the live show. */
export function useDeckShowActions({
    deck,
    editor,
    control,
    show,
    onStarted,
}: {
    deck: Pick<SlideDeck, 'id' | 'slides'>;
    editor: ReturnType<typeof useDeckEditor>;
    control: ShowControl;
    show: ShowSnapshot['show'];
    onStarted(): void;
}) {
    const { draft, dispatch, dirty } = editor;

    const startShow = async (slideId?: string) => {
        if (dirty && !(await editor.save())) return;

        if (await control.send({ action: 'open', deckId: deck.id, slideId }))
            onStarted();
    };

    const savedIds = useMemo(
        () => new Set(deck.slides.map((s) => s.id)),
        [deck.slides]
    );

    return {
        startShow,
        menu: {
            cover: {
                coverId:
                    show?.cover?.deckId === deck.id
                        ? show.cover.slide.id
                        : null,
                savedIds,
                toggle: (id: string, isCover: boolean) =>
                    void control.send(
                        isCover
                            ? { action: 'clearCover' }
                            : {
                                  action: 'setCover',
                                  deckId: deck.id,
                                  slideId: id,
                              }
                    ),
            },
            duplicate: (id: string) => dispatch({ type: 'duplicate', id }),
            replaceImage: (id: string, file: File) =>
                void editor.upload.replaceImage(id, file),
            startFrom: (id: string) => void startShow(id),
            toggleHidden: (id: string) =>
                dispatch({
                    type: 'update',
                    id,
                    patch: {
                        hidden: !draft.slides.find((s) => s.id === id)?.hidden,
                    },
                }),
        },
    };
}
