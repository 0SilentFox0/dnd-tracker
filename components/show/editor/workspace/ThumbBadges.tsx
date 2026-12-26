'use client';

import { useTranslations } from 'next-intl';
import { EyeOff, Music, Puzzle, Star } from 'lucide-react';

import type { Slide } from '@/types/media/show';

export function ThumbBadges({
    slide,
    index,
    isCover,
}: {
    slide: Slide;
    index: number;
    isCover: boolean;
}) {
    const t = useTranslations('show');

    const te = useTranslations('showEditor');

    return (
        <span className="absolute bottom-2 left-2 flex items-center gap-1 rounded-sm bg-black/60 px-1.5 text-xs text-white tabular-nums">
            {index + 1}
            {slide.hidden && (
                <EyeOff
                    role="img"
                    aria-label={t('hiddenMark')}
                    className="size-3"
                />
            )}
            {isCover && (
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
    );
}
