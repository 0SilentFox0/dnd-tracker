'use client';

import type { Dispatch, ReactNode, Ref } from 'react';
import { useTranslations } from 'next-intl';

import { SlideFilmstripThumb } from './SlideFilmstripThumb';

import { useScrollIntoViewOnChange } from '@/lib/hooks/common';
import type { DeckDraftAction } from '@/lib/utils/show/deck-draft';
import type { Slide } from '@/types/show';

export function SlideFilmstrip({
    slides,
    selectedId,
    actions,
    add,
}: {
    slides: Slide[];
    selectedId: string | null;
    actions: {
        select(id: string): void;
        dispatch: Dispatch<DeckDraftAction>;
        remove(id: string): void;
    };
    add: ReactNode;
}) {
    const t = useTranslations('show');

    const scrollRef = useScrollIntoViewOnChange(selectedId);

    const { select, dispatch, remove } = actions;

    const thumbActions = {
        select,
        remove,
        move: (id: string, dir: -1 | 1) => dispatch({ type: 'move', id, dir }),
    };

    return (
        <div className="flex items-start gap-3">
            <div className="shrink-0" data-tour="show.add">
                {add}
            </div>
            <ol
                aria-label={t('workspace.filmstrip')}
                className="flex min-w-0 flex-1 gap-2 overflow-x-auto pb-2"
            >
                {slides.map((slide, i) => (
                    <SlideFilmstripThumb
                        key={slide.id}
                        slide={slide}
                        index={i}
                        position={{
                            selected: slide.id === selectedId,
                            first: i === 0,
                            last: i === slides.length - 1,
                        }}
                        actions={thumbActions}
                        scrollRef={
                            slide.id === selectedId
                                ? (scrollRef as Ref<HTMLLIElement>)
                                : undefined
                        }
                    />
                ))}
            </ol>
        </div>
    );
}
