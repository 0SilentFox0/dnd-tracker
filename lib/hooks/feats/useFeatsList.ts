'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';

import { useCreateFeat, useDeleteFeat, useFeats } from './useFeats';

import { FEAT_TYPES } from '@/lib/constants/choices';
import { useLibraryList, useRailGroups, useSearch } from '@/lib/hooks/common';
import { featCatalogStats } from '@/lib/utils/feats/catalog-stats';
import type { FeatData, FeatFormData } from '@/types/choices';

const featFields = (feat: FeatData) => [feat.name];

const featType = (feat: FeatData) => feat.type;

export function useFeatsList(campaignId: string) {
    const t = useTranslations('feats');

    const list = useLibraryList({
        query: useFeats(campaignId),
        create: useCreateFeat(campaignId),
        remove: useDeleteFeat(campaignId),
        texts: {
            confirmDelete: t('list.confirmDelete'),
            deleteError: t('list.deleteError'),
            createError: t('list.createError'),
        },
    });

    const all = list.items;

    const search = useSearch(all, featFields);

    const { groups, visible, rail } = useRailGroups(
        search.items,
        featType,
        FEAT_TYPES
    );

    const stats = useMemo(() => featCatalogStats(all), [all]);

    return {
        feats: visible,
        all,
        stats,
        search,
        groups,
        rail,
        isLoading: list.isLoading,
        loadError: list.loadError,
        reload: list.reload,
        leavingIds: list.leavingIds,
        createDialog: list.createDialog,
        actions: {
            createFeat: (data: FeatFormData) => list.create(data),
            deleteFeat: list.remove,
        },
    };
}
