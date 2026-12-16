'use client';

import type { KeyboardEvent } from 'react';
import { type RefObject, useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ChevronUp,
    Music,
    Puzzle,
    Trash2,
} from 'lucide-react';

import { ActionsMenu } from '@/components/common/entity/ActionsMenu';
import { HudButton } from '@/components/hud';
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

    const li = useRef<HTMLLIElement | null>(null);

    const moved = useRef(false);

    useEffect(() => {
        if (!moved.current) return;

        moved.current = false;

        li.current?.querySelector<HTMLElement>('[aria-label][aria-current], button')?.focus();
    }, [index]);

    const onKeyDownCapture = (e: KeyboardEvent<HTMLLIElement>) => {
        if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;

        moved.current = true;

        if (e.target !== e.currentTarget.querySelector('button')) {
            e.preventDefault();
            e.stopPropagation();
            actions.move(slide.id, e.key === 'ArrowUp' ? -1 : 1);
            e.currentTarget.querySelector('button')?.focus();
        }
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
                vertical ? 'relative w-full shrink-0' : 'relative w-40 shrink-0',
                isDragging && 'z-10 opacity-70'
            )}
        >
            <div ref={scrollRef}>
                <HudButton
                    {...attributes}
                    {...listeners}
                    aria-label={t('slide', { index: index + 1 })}
                    aria-current={selected || undefined}
                    onClick={() => actions.select(slide.id)}
                    className={cn(
                        'relative block aspect-video w-full overflow-hidden rounded-lg border bg-black',
                        selected
                            ? 'border-hud-accent ring-1 ring-hud-accent'
                            : 'border-hud-rule'
                    )}
                >
                    <SlideThumb
                        slide={slide}
                        width={320}
                        height={180}
                        className="size-full object-contain"
                        label
                    />
                    <span
                        className={cn(
                            'absolute top-1 left-1 rounded-sm px-1.5 text-xs',
                            selected
                                ? 'bg-hud-accent text-hud-accent-ink'
                                : 'bg-hud-panel text-hud-bone'
                        )}
                    >
                        {index + 1}
                    </span>
                    {slide.kind === 'puzzle' && (
                        <span
                            aria-label={t('grid.puzzle')}
                            className="absolute bottom-1 left-1 rounded-sm bg-hud-panel p-0.5 text-hud-ink"
                        >
                            <Puzzle className="size-3.5" />
                        </span>
                    )}
                    {slide.trackId && (
                        <span
                            aria-label={t('grid.hasTrack')}
                            className="absolute right-1 bottom-1 rounded-sm bg-hud-panel p-0.5 text-hud-ink"
                        >
                            <Music className="size-3.5" />
                        </span>
                    )}
                </HudButton>
                <div className="absolute top-0.5 right-0.5">
                    <ActionsMenu
                        label={t('workspace.thumbMenu')}
                        triggerSize="icon"
                        triggerClassName="size-7 bg-hud-panel"
                        actions={[
                            {
                                label: t(vertical ? 'grid.moveUp' : 'grid.moveLeft'),
                                icon: vertical ? ChevronUp : ChevronLeft,
                                disabled: first,
                                onSelect: () => actions.move(slide.id, -1),
                            },
                            {
                                label: t(
                                    vertical ? 'grid.moveDown' : 'grid.moveRight'
                                ),
                                icon: vertical ? ChevronDown : ChevronRight,
                                disabled: last,
                                onSelect: () => actions.move(slide.id, 1),
                            },
                            {
                                label: t('grid.remove'),
                                icon: Trash2,
                                destructive: true,
                                separatorBefore: true,
                                onSelect: () => actions.remove(slide.id),
                            },
                        ]}
                    />
                </div>
                {slide.title && (
                    <p
                        className="mt-1 truncate text-xs text-hud-bone"
                        title={slide.title}
                    >
                        {slide.title}
                    </p>
                )}
            </div>
        </li>
    );
}
