'use client';

import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';

import {
    createWorldMarker,
    deleteWorldMarker,
    updateWorldMarker,
} from '@/lib/api/world';
import { useCrudMutation } from '@/lib/hooks/common';
import { worldKeys } from '@/lib/hooks/world/keys';
import type {
    CreateWorldMarkerData,
    UpdateWorldMarkerData,
    WorldMapDetail,
} from '@/types/campaign/world';

/** Update and remove are optimistic on the cached map; a failure puts it back. */
export function useMarkerMutations(campaignId: string, mapId: string | null) {
    const queryClient = useQueryClient();

    const t = useTranslations('world.errors');

    const mapKey = worldKeys.map(campaignId, mapId ?? '');

    const patchDetail = (fn: (d: WorldMapDetail) => WorldMapDetail) =>
        queryClient.setQueryData<WorldMapDetail>(mapKey, (d) =>
            d ? fn(d) : d
        );

    const snapshot = async () => {
        await queryClient.cancelQueries({ queryKey: mapKey });

        return queryClient.getQueryData<WorldMapDetail>(mapKey) ?? null;
    };

    const restore = (
        _e: unknown,
        _v: unknown,
        prev: WorldMapDetail | null | undefined
    ) => {
        if (prev) queryClient.setQueryData(mapKey, prev);
    };

    const create = useCrudMutation({
        mutationFn: (data: CreateWorldMarkerData) =>
            createWorldMarker(campaignId, data),
        invalidateKeys: () => [mapKey],
        errorText: t('createMarker'),
    });

    const update = useCrudMutation({
        mutationFn: ({
            id,
            data,
        }: {
            id: string;
            data: UpdateWorldMarkerData;
        }) => updateWorldMarker(campaignId, id, data),
        onMutate: async ({ id, data }) => {
            const prev = await snapshot();

            patchDetail((d) => ({
                ...d,
                markers: d.markers.map((m) =>
                    m.id === id ? { ...m, ...data } : m
                ),
            }));

            return prev;
        },
        onError: restore,
        invalidateKeys: () => [mapKey],
        errorText: t('saveMarker'),
    });

    const remove = useCrudMutation({
        mutationFn: (id: string) => deleteWorldMarker(campaignId, id),
        onMutate: async (id) => {
            const prev = await snapshot();

            patchDetail((d) => ({
                ...d,
                markers: d.markers.filter((m) => m.id !== id),
            }));

            return prev;
        },
        onError: restore,
        invalidateKeys: () => [
            worldKeys.maps(campaignId),
            mapKey,
        ],
        errorText: t('deleteMarker'),
    });

    return { create, update, remove };
}
