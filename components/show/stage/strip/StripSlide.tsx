'use client';

import type { Ref } from 'react';
import { useTranslations } from 'next-intl';
import { EyeOff, Lock, Music } from 'lucide-react';

import { CoverToggle } from './ShowCover';

import { HUD_FRAME_LIT, HudButton } from '@/components/hud';
import { SlideThumb } from '@/components/show/SlideThumb';
import { cn } from '@/lib/utils';
import type { Slide } from '@/types/media/show';

export function StripSlide({
    ref,
    slide,
    index,
    grid,
    state: { current, isCover },
    actions,
}: {
    ref?: Ref<HTMLLIElement>;
    slide: Slide;
    index: number;
    grid: boolean;
    state: { current: boolean; isCover: boolean };
    actions: { open(slideId: string): void; toggleCover(slideId: string): void };
}) {
    const t = useTranslations('show');

    return (
        <li
            ref={ref}
            className={cn(
                'group relative',
                grid
                    ? 'w-full'
                    : 'aspect-video h-14 shrink-0 min-[1600px]:h-20'
            )}
        >
            <HudButton
                type="button"
                aria-current={current || undefined}
                aria-label={
                    slide.title
                        ? t('deckStrip.slideTitled', {
                              index: index + 1,
                              title: slide.title,
                          })
                        : t('slide', { index: index + 1 })
                }
                onClick={(e) => {
                    // the second click of a double click would only 409
                    if (e.detail <= 1) actions.open(slide.id);
                }}
                title={slide.title}
                className={cn(
                    'block overflow-hidden p-1 transition',
                    grid ? 'relative w-full' : 'absolute inset-0',
                    current ? HUD_FRAME_LIT : 'opacity-60 hover:opacity-100'
                )}
            >
                <SlideThumb
                    slide={slide}
                    width={160}
                    height={90}
                    className={cn(
                        'rounded-sm object-cover',
                        grid ? 'aspect-video h-auto w-full' : 'size-full',
                        slide.hidden && 'opacity-50'
                    )}
                    label
                    layers={{ fit: 'cover' }}
                />
                <span className="absolute inset-x-1 bottom-1 truncate bg-[color-mix(in_srgb,var(--palette-art-shadow)_80%,transparent)] px-1.5 py-0.5 text-xs text-[var(--stage-ink,var(--color-hud-bone))] opacity-0 transition group-hover:opacity-100">
                    {index + 1}. {slide.title ?? t('deckStrip.untitled')}
                </span>
            </HudButton>
            <span
                data-slide-number
                className="pointer-events-none absolute bottom-2 left-2 flex items-center gap-1 rounded-sm bg-black/60 px-1 text-xs text-white tabular-nums group-hover:opacity-0"
            >
                {index + 1}
                {slide.hidden && (
                    <EyeOff
                        role="img"
                        aria-label={t('hiddenMark')}
                        className="size-3"
                    />
                )}
            </span>
            {slide.audience && (
                <Lock
                    aria-label={t('deckStrip.audience', {
                        count: slide.audience.length,
                    })}
                    className="absolute right-2 bottom-2 size-3 text-hud-bone drop-shadow"
                />
            )}
            {slide.trackId && (
                <Music
                    aria-label={t('deckStrip.hasTrack')}
                    className="absolute top-2 right-2 size-3 text-hud-bone drop-shadow"
                />
            )}
            {!slide.audience && (
                <CoverToggle
                    isCover={isCover}
                    onToggle={() => actions.toggleCover(slide.id)}
                />
            )}
        </li>
    );
}
