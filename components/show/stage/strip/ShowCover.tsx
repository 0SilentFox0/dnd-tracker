'use client';

import { useTranslations } from 'next-intl';
import { Star, X } from 'lucide-react';

import { SHOW_TONE, ShowButton } from '../show-ui';

import { HudButton } from '@/components/hud';
import { SlideThumb } from '@/components/show/SlideThumb';
import { cn } from '@/lib/utils';
import type { ShowState } from '@/types/media/show';

export function CoverChip({
    cover,
    onClear,
}: {
    cover: NonNullable<ShowState['cover']>;
    onClear(): void;
}) {
    const t = useTranslations('show');

    return (
        <span
            className={cn('flex items-center gap-1 text-xs', SHOW_TONE.muted)}
            title={t('deckStrip.coverTitle', {
                title: cover.slide.title ?? t('deckStrip.untitledLower'),
            })}
        >
            <Star className="size-3 fill-current" />
            <SlideThumb
                slide={cover.slide}
                alt={t('deckStrip.cover')}
                width={64}
                height={36}
                className="h-[18px] w-8 rounded-sm object-cover"
            />
            <ShowButton
                aria-label={t('deckStrip.clearCover')}
                className="h-6 min-w-6 px-1"
                onClick={onClear}
            >
                <X className="size-3" />
            </ShowButton>
        </span>
    );
}

export function CoverToggle({
    isCover,
    onToggle,
}: {
    isCover: boolean;
    onToggle(): void;
}) {
    const t = useTranslations('show');

    const label = isCover ? t('deckStrip.isCover') : t('deckStrip.makeCover');

    return (
        <HudButton
            type="button"
            aria-pressed={isCover}
            aria-label={label}
            title={label}
            onClick={onToggle}
            className={cn(
                'absolute top-1.5 left-1.5 rounded-sm p-0.5 text-hud-accent-fg drop-shadow transition',
                !isCover &&
                    'opacity-40 group-hover:opacity-100 focus-visible:opacity-100'
            )}
        >
            <Star className={cn('size-3', isCover && 'fill-current')} />
        </HudButton>
    );
}
