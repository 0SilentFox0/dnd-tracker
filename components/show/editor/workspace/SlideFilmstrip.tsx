'use client';

import type { Dispatch, ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { closestCenter, DndContext, type Modifier } from '@dnd-kit/core';
import {
    horizontalListSortingStrategy,
    SortableContext,
    verticalListSortingStrategy,
} from '@dnd-kit/sortable';

import type { SlideMenuActions } from '../menu/slide-menu-items';
import { SlideFilmstripThumb } from './SlideFilmstripThumb';

import { useScrollIntoViewOnChange } from '@/lib/hooks/common';
import { useFilmstripSort } from '@/lib/hooks/show';
import type { DeckDraftAction } from '@/lib/utils/show/deck-draft';
import type { Slide } from '@/types/media/show';

const lockX: Modifier = ({ transform }) => ({ ...transform, x: 0 });

export function SlideFilmstrip({
    slides,
    selectedId,
    actions,
    add,
    footer,
    orientation = 'horizontal',
}: {
    slides: Slide[];
    selectedId: string | null;
    actions: {
        select(id: string): void;
        open(id: string): void;
        dispatch: Dispatch<DeckDraftAction>;
        remove(id: string): void;
        menu?: Omit<SlideMenuActions, 'move' | 'remove'>;
    };
    add: ReactNode;
    footer?: ReactNode;
    orientation?: 'vertical' | 'horizontal';
}) {
    const te = useTranslations('showEditor');

    const vertical = orientation === 'vertical';

    const scrollRef = useScrollIntoViewOnChange(selectedId);

    const { select, open, dispatch, remove, menu } = actions;

    const sort = useFilmstripSort({ slides, dispatch, select });

    const thumbActions = {
        select: open,
        remove,
        menu,
        move: (id: string, dir: -1 | 1) => dispatch({ type: 'move', id, dir }),
    };

    const addSlot = (
        <div
            data-tour="show.add"
            className={
                vertical
                    ? 'sticky top-0 z-10 bg-hud-page pb-2'
                    : 'shrink-0 self-center'
            }
        >
            {add}
        </div>
    );

    return (
        <div
            className={vertical ? 'flex h-full min-h-0 flex-col gap-2' : 'flex'}
        >
            <div
                className={
                    vertical
                        ? 'min-h-0 flex-1 overflow-y-auto pr-1'
                        : 'flex min-w-0 flex-1 items-start gap-2 overflow-x-auto pb-2'
                }
            >
                {vertical && addSlot}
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
                            aria-label={te('workspace.filmstrip')}
                            className={
                                vertical
                                    ? 'flex flex-col gap-2'
                                    : 'flex shrink-0 gap-2'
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
                        </ol>
                    </SortableContext>
                </DndContext>
                {!vertical && addSlot}
            </div>
            {footer && <div className="shrink-0">{footer}</div>}
        </div>
    );
}
