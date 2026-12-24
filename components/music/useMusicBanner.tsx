'use client';

import { useTranslations } from 'next-intl';
import { Clock, Heart, Layers, Music } from 'lucide-react';

import { CatalogArt } from '@/components/common/catalog/CatalogArt';
import type { CatalogShellProps } from '@/components/common/catalog/CatalogShell';
import type { useMusicPage } from '@/lib/hooks/music';

export function useMusicBanner(
    stats: ReturnType<typeof useMusicPage>['stats']
): NonNullable<CatalogShellProps['banner']> {
    const t = useTranslations('music.page');

    return {
        art: <CatalogArt name="music" />,
        stats: [
            {
                key: 'tracks',
                icon: <Music className="size-5" />,
                value: stats.tracks,
                label: t('stats.tracks'),
            },
            {
                key: 'categories',
                icon: <Layers className="size-5" />,
                value: stats.categories,
                label: t('stats.categories'),
            },
            {
                key: 'duration',
                icon: <Clock className="size-5" />,
                value: t('durationValue', {
                    hours: Math.floor(stats.durationSec / 3600),
                    minutes: Math.floor((stats.durationSec % 3600) / 60),
                }),
                label: t('stats.duration'),
            },
            {
                key: 'favorites',
                icon: <Heart className="size-5" />,
                value: stats.favorites,
                label: t('stats.favorites'),
            },
        ],
    };
}
