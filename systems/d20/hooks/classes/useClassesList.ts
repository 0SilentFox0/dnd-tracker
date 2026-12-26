'use client';

import { useMemo } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { useClasses, useCreateClass, useDeleteClass } from './index';

import { useLibraryList, useRailGroups, useSearch } from '@/lib/hooks/common';
import { CLASS_CASTERS } from '@/systems/d20/constants/classes';
import { classCatalogStats } from '@/systems/d20/rules/classes/reference/catalog-stats';
import type { ClassFormData } from '@/systems/d20/rules/classes/types';
import type { GameClassData } from '@/systems/d20/types/classes';

const searchFields = (c: GameClassData) => [
    c.name,
    ...c.subclasses.map((s) => s.name),
];

const casterOf = (c: GameClassData) => c.caster;

export function useClassesList(campaignId: string) {
    const t = useTranslations('classes');

    const locale = useLocale();

    const list = useLibraryList({
        query: useClasses(campaignId),
        create: useCreateClass(campaignId),
        remove: useDeleteClass(campaignId),
        texts: {
            confirmDelete: t('list.confirmDelete'),
            deleteError: t('list.deleteError'),
            createError: t('list.createError'),
        },
    });

    const classes = useMemo(() => {
        const collator = new Intl.Collator(locale);

        return [...list.items].sort((a, b) => collator.compare(a.name, b.name));
    }, [list.items, locale]);

    const search = useSearch(classes, searchFields);

    const { groups, visible, rail } = useRailGroups(
        search.items,
        casterOf,
        CLASS_CASTERS
    );

    const stats = useMemo(() => classCatalogStats(classes), [classes]);

    return {
        classes,
        visible,
        groups,
        stats,
        rail,
        search,
        isLoading: list.isLoading,
        loadError: list.loadError,
        reload: list.reload,
        createDialog: list.createDialog,
        actions: {
            createClass: (data: ClassFormData) => list.create(data),
            deleteClass: list.remove,
        },
    };
}
