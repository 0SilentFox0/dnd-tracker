'use client';

import { useTranslations } from 'next-intl';

import {
    createWorldLayer,
    deleteWorldLayer,
    setWorldLayerHeroes,
    updateWorldLayer,
} from '@/lib/api/world';
import { isConflict,useCrudMutation, useOptionalNotify } from '@/lib/hooks/common';
import { worldKeys } from '@/lib/hooks/world/keys';
import type {
    CreateWorldLayerData,
    DeleteWorldLayerMode,
    UpdateWorldLayerData,
} from '@/types/campaign/world';

export function useWorldLayers(campaignId: string, mapId: string) {
    const t = useTranslations('world.errors');

    const notify = useOptionalNotify();

    const invalidateKeys = () => [
        worldKeys.mapAll(campaignId),
        worldKeys.viewAll(campaignId),
    ];

    const create = useCrudMutation({
        mutationFn: (data: Omit<CreateWorldLayerData, 'mapId'>) =>
            createWorldLayer(campaignId, { ...data, mapId }),
        invalidateKeys,
        errorText: t('createLayer'),
    });

    const update = useCrudMutation({
        mutationFn: ({
            id,
            data,
        }: {
            id: string;
            data: UpdateWorldLayerData;
        }) => updateWorldLayer(campaignId, id, data),
        invalidateKeys,
        errorText: t('saveLayer'),
    });

    const setHeroes = useCrudMutation({
        mutationFn: ({ id, heroIds }: { id: string; heroIds: string[] }) =>
            setWorldLayerHeroes(campaignId, id, heroIds),
        invalidateKeys,
        errorText: t('saveLayer'),
        // each toggle sends the whole list: in order, or an older one lands last
        scope: { id: `world-layer-heroes:${campaignId}` },
    });

    const remove = useCrudMutation({
        mutationFn: ({
            id,
            mode,
        }: {
            id: string;
            mode?: DeleteWorldLayerMode;
        }) => deleteWorldLayer(campaignId, id, mode),
        invalidateKeys,
        onError: (error) =>
            notify(
                isConflict(error)
                    ? t('deleteLayerNested')
                    : t('deleteLayer')
            ),
    });

    return { create, update, setHeroes, remove };
}
