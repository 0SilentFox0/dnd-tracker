'use client';

import { useTranslations } from 'next-intl';
import { Pause, Play } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { cn } from '@/lib/utils';

export function TrackPlayButton({
    playing,
    onToggle,
    tour,
}: {
    playing: boolean;
    onToggle(): void;
    tour: boolean;
}) {
    const t = useTranslations('music.list');

    return (
        <HudButton
            aria-label={playing ? t('pause') : t('play')}
            aria-pressed={playing}
            data-tour={tour ? 'music.play' : undefined}
            onClick={onToggle}
            className={cn(
                'grid size-12 shrink-0 place-items-center rounded-full bg-hud-field text-hud-ink ring-2 ring-hud-accent-2 hover:ring-hud-accent',
                playing && 'text-hud-accent-fg ring-hud-accent'
            )}
        >
            {playing ? (
                <Pause className="size-5 fill-current" />
            ) : (
                <Play className="size-5 fill-current" />
            )}
        </HudButton>
    );
}
