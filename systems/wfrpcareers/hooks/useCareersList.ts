'use client';

import { useCallback, useMemo } from 'react';
import { useTranslations } from 'next-intl';

import { useCareers, useDeleteCareer } from './useCareers';

import {
    useConfirm,
    useNotify,
    useRailGroups,
    useSearch,
} from '@/lib/hooks/common';
import { errorMessage } from '@/lib/utils/common/error-message';
import { careerCatalogStats } from '@/systems/wfrpcareers/rules/catalog-stats';
import type { CareerData } from '@/systems/wfrpcareers/rules/types';

const searchFields = (c: CareerData) => [
    c.name,
    c.class,
    ...c.tiers.map((tier) => tier.name),
];

const classOf = (c: CareerData) => c.class;

const NO_CAREERS: CareerData[] = [];

export function useCareersList(campaignId: string) {
    const t = useTranslations('wfrpCareers');

    const tc = useTranslations('common.actions');

    const query = useCareers(campaignId);

    const remove = useDeleteCareer(campaignId);

    const confirm = useConfirm();

    const notify = useNotify();

    const careers = query.data ?? NO_CAREERS;

    const search = useSearch(careers, searchFields);

    const { groups, visible, rail } = useRailGroups(search.items, classOf);

    const stats = useMemo(() => careerCatalogStats(careers), [careers]);

    const deleteCareer = useCallback(
        async (career: CareerData) => {
            if (
                !(await confirm({
                    title: t('page.deleteTitle', { name: career.name }),
                    description: t('page.deleteBody'),
                    confirmLabel: tc('delete'),
                    destructive: true,
                }))
            )
                return;

            try {
                await remove.mutateAsync(career.id);
            } catch (e) {
                await notify(errorMessage(e, t('page.deleteFailed')));
            }
        },
        [confirm, notify, remove, t, tc]
    );

    return {
        careers,
        visible,
        groups,
        stats,
        rail,
        search,
        isLoading: query.isLoading,
        loadError: query.isError ? query.error : null,
        reload: () => void query.refetch(),
        actions: { deleteCareer },
    };
}
