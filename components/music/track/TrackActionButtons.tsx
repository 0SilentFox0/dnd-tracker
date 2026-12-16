'use client';

import { useTranslations } from 'next-intl';
import { Heart, Pencil } from 'lucide-react';

import type { TrackItemProps } from './track-item';
import { TrackMenu } from './TrackMenu';

import { HudIconButton } from '@/components/hud';
import { cn } from '@/lib/utils';

export function TrackActionButtons(props: TrackItemProps) {
    const { track, actions } = props;

    const t = useTranslations();

    return (
        <div className="flex shrink-0 items-center">
            <HudIconButton
                size="md"
                tone={track.isFavorite ? 'gold' : 'muted'}
                aria-pressed={track.isFavorite}
                aria-label={
                    track.isFavorite
                        ? t('music.card.favoriteRemove')
                        : t('music.card.favoriteAdd')
                }
                onClick={() => actions.onFavorite(!track.isFavorite)}
            >
                <Heart
                    className={cn('size-4', track.isFavorite && 'fill-current')}
                />
            </HudIconButton>
            <HudIconButton
                size="md"
                tone="muted"
                aria-label={t('common.actions.edit')}
                onClick={actions.onEdit}
            >
                <Pencil className="size-4" />
            </HudIconButton>
            <TrackMenu {...props} />
        </div>
    );
}
