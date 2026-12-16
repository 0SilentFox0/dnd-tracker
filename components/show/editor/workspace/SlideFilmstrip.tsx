'use client';

import type { Dispatch, ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { closestCenter, DndContext } from '@dnd-kit/core';
import {
    horizontalListSortingStrategy,
    SortableContext,
} from '@dnd-kit/sortable';

import { SlideFilmstripThumb } from './SlideFilmstripThumb';

import { useScrollIntoViewOnChange } from '@/lib/hooks/common';
import { useFilmstripSort } from '@/lib/hooks/show';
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
        open(id: string): void;
        dispatch: Dispatch<DeckDraftAction>;
        remove(id: string): void;
    };
    add: ReactNode;
}) {
    const t = useTranslations('show');

    const scrollRef = useScrollIntoViewOnChange(selectedId);

    const { select, open, dispatch, remove } = actions;

    const sort = useFilmstripSort({ slides, dispatch, select });

    const thumbActions = {
        select: open,
        remove,
        move: (id: string, dir: -1 | 1) => dispatch({ type: 'move', id, dir }),
    };

    return (
        <div className="flex items-start gap-3">
            <div className="shrink-0" data-tour="show.add">
                {add}
            </div>
            <DndContext
                sensors={sort.sensors}
                collisionDetection={closestCenter}
                onDragEnd={sort.onDragEnd}
                accessibility={sort.accessibility}
            >
                <SortableContext
                    items={sort.ids}
                    strategy={horizontalListSortingStrategy}
                >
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
                                        ? scrollRef
                                        : undefined
                                }
                            />
                        ))}
                    </ol>
                </SortableContext>
            </DndContext>
        </div>
    );
}
