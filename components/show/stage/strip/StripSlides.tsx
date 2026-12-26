'use client';

import { useEffect, useRef } from 'react';

import { StripSlide } from './StripSlide';

import type { ShowControl } from '@/lib/hooks/show';
import type { ShowState, SlideDeck } from '@/types/media/show';

export function StripSlides({
    deck,
    show,
    control,
    grid,
    contained,
}: {
    deck: SlideDeck;
    show: ShowState | null;
    control: ShowControl;
    grid: boolean;
    // keep the current slide in view by scrolling the list only, never its ancestors
    contained: boolean;
}) {
    const currentRef = useRef<HTMLLIElement>(null);

    const currentId = show?.slide?.id;

    const coverId =
        show?.cover?.deckId === deck.id ? show.cover.slide.id : null;

    useEffect(() => {
        const item = currentRef.current;

        const list = item?.parentElement;

        if (!item || !list) return;

        if (!contained) {
            item.scrollIntoView?.({
                inline: grid ? 'nearest' : 'center',
                block: 'nearest',
            });

            return;
        }

        const a = item.getBoundingClientRect();

        const b = list.getBoundingClientRect();

        if (a.top < b.top) list.scrollTop -= b.top - a.top;
        else if (a.bottom > b.bottom) list.scrollTop += a.bottom - b.bottom;
    }, [currentId, deck, grid, contained]);

    const actions = {
        open: (slideId: string) =>
            void control.send({ action: 'open', deckId: deck.id, slideId }),
        toggleCover: (slideId: string) =>
            void control.send(
                slideId === coverId
                    ? { action: 'clearCover' }
                    : { action: 'setCover', deckId: deck.id, slideId }
            ),
    };

    return (
        <ol
            className={
                grid
                    ? 'grid grid-cols-3 gap-2'
                    : 'flex min-w-0 flex-1 gap-2 overflow-x-auto [mask-image:linear-gradient(90deg,transparent,#000_16px,#000_calc(100%-16px),transparent)] px-2 py-1'
            }
        >
            {deck.slides.map((slide, i) => {
                const current =
                    show?.deckId === deck.id && slide.id === currentId;

                return (
                    <StripSlide
                        key={slide.id}
                        ref={current ? currentRef : undefined}
                        slide={slide}
                        index={i}
                        grid={grid}
                        state={{ current, isCover: slide.id === coverId }}
                        actions={actions}
                    />
                );
            })}
        </ol>
    );
}
