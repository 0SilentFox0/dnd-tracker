'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';

import {
    useBackgrounds,
    useCreateBackground,
    useDeleteBackground,
} from '@/lib/hooks/backgrounds';

import { useLibraryList, useSearch } from '@/lib/hooks/common';
import { backgroundCatalogStats } from '@/systems/d20/rules/backgrounds/catalog-stats';
import type { BackgroundData } from '@/types/backgrounds';

const backgroundFields = (background: BackgroundData) => [background.name];

export function useBackgroundsList(campaignId: string) {
    const t = useTranslations('backgrounds');

    const list = useLibraryList({
        query: useBackgrounds(campaignId),
        create: useCreateBackground(campaignId),
        remove: useDeleteBackground(campaignId),
        texts: {
            confirmDelete: t('list.confirmDelete'),
            deleteError: t('list.deleteError'),
            createError: t('list.createError'),
        },
    });

    const search = useSearch(list.items, backgroundFields);

    const stats = useMemo(
        () => backgroundCatalogStats(list.items),
        [list.items]
    );

    return { ...list, search, stats };
}
