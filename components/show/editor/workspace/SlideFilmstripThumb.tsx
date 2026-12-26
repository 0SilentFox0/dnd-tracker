'use client';

import type { RefObject } from 'react';
import { useTranslations } from 'next-intl';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

import type { SlideMenuActions } from '../menu/slide-menu-items';
import { SlideMenu } from '../menu/SlideMenu';
import { ThumbBadges } from './ThumbBadges';

import { HUD_FRAME_LIT, HudButton } from '@/components/hud';
import { SlideThumb } from '@/components/show/SlideThumb';
import { useReducedMotion } from '@/lib/hooks/common';
import { useThumbMove } from '@/lib/hooks/show';
import { cn } from '@/lib/utils';
import type { Slide } from '@/types/media/show';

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

    const { bind, onKeyDownCapture } = useThumbMove(index, (dir) =>
        actions.move(slide.id, dir)
    );

    return (
        <li
            ref={(node) => {
                bind(node);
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
                    <ThumbBadges
                        slide={slide}
                        index={index}
                        isCover={actions.menu?.cover?.coverId === slide.id}
                    />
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
