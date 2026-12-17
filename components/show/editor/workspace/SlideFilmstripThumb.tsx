'use client';

import type { KeyboardEvent } from 'react';
import { type RefObject, useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { EyeOff, Music, Puzzle, Star } from 'lucide-react';

import type { SlideMenuActions } from '../menu/slide-menu-items';
import { SlideMenu } from '../menu/SlideMenu';

import { HUD_FRAME_LIT, HudButton } from '@/components/hud';
import { SlideThumb } from '@/components/show/SlideThumb';
import { useReducedMotion } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import type { Slide } from '@/types/show';

export function SlideFilmstripThumb({
    slide,
    index,
    position,
    actions,
    scrollRef,
    vertical = false,
}: {
    slide: Slide;
    index: number;
    position: { selected: boolean; first: boolean; last: boolean };
    actions: {
        select(id: string): void;
        move(id: string, dir: -1 | 1): void;
        remove(id: string): void;
        menu?: Omit<SlideMenuActions, 'move' | 'remove'>;
    };
    scrollRef?: RefObject<HTMLDivElement | null>;
    vertical?: boolean;
}) {
    const t = useTranslations('show');

    const te = useTranslations('showEditor');

    const { selected, first, last } = position;

    const reducedMotion = useReducedMotion();

    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id: slide.id });

    const li = useRef<HTMLLIElement | null>(null);

    const moved = useRef(false);

    useEffect(() => {
        if (!moved.current) return;

        moved.current = false;

        li.current
            ?.querySelector<HTMLElement>('[aria-label][aria-current], button')
            ?.focus();
    }, [index]);

    const onKeyDownCapture = (e: KeyboardEvent<HTMLLIElement>) => {
        if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;

        moved.current = true;

        e.preventDefault();
        e.stopPropagation();
        actions.move(slide.id, e.key === 'ArrowUp' ? -1 : 1);
        e.currentTarget.querySelector('button')?.focus();
    };

    return (
        <li
            ref={(node) => {
                li.current = node;
                setNodeRef(node);
            }}
            onKeyDownCapture={onKeyDownCapture}
            style={{
                transform: CSS.Translate.toString(transform),
                transition: reducedMotion ? undefined : transition,
            }}
            className={cn(
                vertical
                    ? 'relative w-full shrink-0'
                    : 'relative w-40 shrink-0',
                isDragging && 'z-10 opacity-70'
            )}
        >
            <div ref={scrollRef} className="relative">
                <HudButton
                    {...attributes}
                    {...listeners}
                    aria-label={t('slide', { index: index + 1 })}
                    aria-current={selected || undefined}
                    title={slide.title}
                    onClick={() => actions.select(slide.id)}
                    className={cn(
                        'relative block w-full p-1',
                        selected
                            ? HUD_FRAME_LIT
                            : 'rounded-lg hover:bg-hud-accent/10'
                    )}
                >
                    <span className="relative block aspect-video w-full overflow-hidden rounded-sm bg-black">
                        <SlideThumb
                            slide={slide}
                            width={320}
                            height={180}
                            className={cn(
                                'size-full object-contain',
                                slide.hidden && 'opacity-50'
                            )}
                            label
                            layers={{ fit: slide.fit ?? 'contain' }}
                        />
                    </span>
                    <span className="absolute bottom-2 left-2 flex items-center gap-1 rounded-sm bg-black/60 px-1.5 text-xs text-white tabular-nums">
                        {index + 1}
                        {slide.hidden && (
                            <EyeOff
                                role="img"
                                aria-label={t('hiddenMark')}
                                className="size-3"
                            />
                        )}
                        {actions.menu?.cover?.coverId === slide.id && (
                            <Star
                                role="img"
                                aria-label={te('slideMenu.coverMark')}
                                className="size-3 fill-current text-hud-accent-fg"
                            />
                        )}
                        {slide.kind === 'puzzle' && (
                            <Puzzle
                                role="img"
                                aria-label={t('grid.puzzle')}
                                className="size-3"
                            />
                        )}
                        {slide.trackId && (
                            <Music
                                role="img"
                                aria-label={t('grid.hasTrack')}
                                className="size-3"
                            />
                        )}
                    </span>
                </HudButton>
                <div className="absolute right-2 bottom-2">
                    <SlideMenu
                        slide={slide}
                        actions={{
                            ...actions.menu,
                            move: actions.move,
                            remove: actions.remove,
                        }}
                        position={{ vertical, first, last }}
                        triggerClassName="size-7 rounded-sm bg-black/60 text-white hover:bg-black/80 hover:text-white"
                    />
                </div>
            </div>
        </li>
    );
}
