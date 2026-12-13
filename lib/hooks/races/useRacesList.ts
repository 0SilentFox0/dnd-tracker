'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import { useCreateRace, useDeleteRace, useRaces } from './useRaces';

import { useConfirm, useRailGroups, useSearch } from '@/lib/hooks/common';
import {
    raceCatalogStats,
    raceCreatureType,
} from '@/lib/utils/races/catalog-stats';
import type { Race, RaceFormData } from '@/types/races';

const raceFields = (race: Race) => [race.name, raceCreatureType(race)];

export function useRacesList(campaignId: string) {
    const t = useTranslations('races');

    const tc = useTranslations('common');

    const confirm = useConfirm();

    const { data: allRaces = [], isLoading } = useRaces(campaignId);

    const search = useSearch(allRaces, raceFields);

    const { groups, visible, rail } = useRailGroups(
        search.items,
        raceCreatureType
    );

    const stats = useMemo(() => raceCatalogStats(allRaces), [allRaces]);

    const create = useCreateRace(campaignId);

    const remove = useDeleteRace(campaignId);

    const [createOpen, setCreateOpen] = useState(false);

    const deleteRace = async (raceId: string) => {
        if (
            await confirm({
                title: t('list.confirmDelete'),
                confirmLabel: tc('actions.delete'),
                destructive: true,
            })
        ) {
            remove.mutate(raceId);
        }
    };

    const createRace = (data: RaceFormData, onSuccess: () => void) =>
        create.mutate(data, {
            onSuccess: () => {
                onSuccess();
                setCreateOpen(false);
            },
        });

    const setOpen = (open: boolean) => {
        if (open) create.reset();

        setCreateOpen(open);
    };

    return {
        races: search.items,
        visible,
        groups,
        rail,
        stats,
        total: allRaces.length,
        isLoading,
        search,
        createDialog: {
            open: createOpen,
            setOpen,
            status: { isPending: create.isPending, error: create.error },
        },
        actions: { createRace, deleteRace },
    };
}
