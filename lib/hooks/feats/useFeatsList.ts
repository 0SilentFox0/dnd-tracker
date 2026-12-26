'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';

import { useCreateFeat, useDeleteFeat, useFeats } from './useFeats';

import { useLibraryList, useRailGroups, useSearch } from '@/lib/hooks/common';
import { featCatalogStats } from '@/lib/utils/feats/catalog-stats';
import { moduleVocab } from '@/lib/utils/rules/systems/vocab';
import type { FeatEntry, FeatEntryForm } from '@/types/content/feats';

const featFields = (feat: FeatEntry) => [feat.name];

const featType = (feat: FeatEntry) => feat.type;

const TYPE_ORDER = moduleVocab('featTypes').map((t) => t.id);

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
        TYPE_ORDER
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
            createFeat: (data: FeatEntryForm) => list.create(data),
            deleteFeat: list.remove,
        },
    };
}
