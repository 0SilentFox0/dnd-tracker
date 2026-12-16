'use client';

import type { Dispatch, ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { closestCenter, DndContext, type Modifier } from '@dnd-kit/core';
import {
    horizontalListSortingStrategy,
    SortableContext,
    verticalListSortingStrategy,
} from '@dnd-kit/sortable';

import { SlideFilmstripThumb } from './SlideFilmstripThumb';

import { useScrollIntoViewOnChange } from '@/lib/hooks/common';
import { useFilmstripSort } from '@/lib/hooks/show';
import type { DeckDraftAction } from '@/lib/utils/show/deck-draft';
import type { Slide } from '@/types/show';

const lockX: Modifier = ({ transform }) => ({ ...transform, x: 0 });

export function SlideFilmstrip({
    slides,
    selectedId,
    actions,
    add,
    orientation = 'horizontal',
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
    orientation?: 'vertical' | 'horizontal';
}) {
    const t = useTranslations('show');

    const vertical = orientation === 'vertical';

    const scrollRef = useScrollIntoViewOnChange(selectedId);

    const { select, open, dispatch, remove } = actions;

    const sort = useFilmstripSort({ slides, dispatch, select });

    const thumbActions = {
        select: open,
        remove,
        move: (id: string, dir: -1 | 1) => dispatch({ type: 'move', id, dir }),
    };

    return (
        <div
            className={
                vertical
                    ? 'flex h-full min-h-0 flex-col'
                    : 'flex items-start'
            }
        >
            <DndContext
                sensors={sort.sensors}
                collisionDetection={closestCenter}
                onDragEnd={sort.onDragEnd}
                accessibility={sort.accessibility}
                modifiers={vertical ? [lockX] : undefined}
            >
                <SortableContext
                    items={sort.ids}
                    strategy={
                        vertical
                            ? verticalListSortingStrategy
                            : horizontalListSortingStrategy
                    }
                >
                    <ol
                        aria-label={t('workspace.filmstrip')}
                        className={
                            vertical
                                ? 'flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-1'
                                : 'flex min-w-0 flex-1 gap-2 overflow-x-auto pb-2'
                        }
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
                                vertical={vertical}
                                scrollRef={
                                    slide.id === selectedId
                                        ? scrollRef
                                        : undefined
                                }
                            />
                        ))}
                        <li
                            className={
                                vertical
                                    ? 'w-full shrink-0'
                                    : 'w-40 shrink-0'
                            }
                            data-tour="show.add"
                        >
                            {add}
                        </li>
                    </ol>
                </SortableContext>
            </DndContext>
        </div>
    );
}
