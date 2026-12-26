'use client';

import { useTranslations } from 'next-intl';

import { worldKeys } from './keys';

import { ApiError } from '@/lib/api/client';
import {
    createWorldMap,
    deleteWorldMap,
    updateWorldMap,
} from '@/lib/api/world';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { useCrudMutation, useOptionalNotify } from '@/lib/hooks/common';
import type { CreateWorldMapData, UpdateWorldMapData } from '@/types/campaign/world';

const MOVE_ERROR_KEYS: Record<
    string,
    'worldMoveCycle' | 'worldRootImmovable' | 'worldNestedExists'
> = {
    [API_ERRORS.WORLD_MOVE_CYCLE]: 'worldMoveCycle',
    [API_ERRORS.WORLD_ROOT_IMMOVABLE]: 'worldRootImmovable',
    [API_ERRORS.WORLD_NESTED_EXISTS]: 'worldNestedExists',
};

export function useMapMutations(campaignId: string, mapId: string | null) {
    const t = useTranslations('world.errors');

    const tErrors = useTranslations('validation');

    const notify = useOptionalNotify();

    const create = useCrudMutation({
        mutationFn: (data: CreateWorldMapData) =>
            createWorldMap(campaignId, data),
        invalidateKeys: () => [
            worldKeys.maps(campaignId),
            ...(mapId ? [worldKeys.map(campaignId, mapId)] : []),
        ],
        errorText: t('createMap'),
    });

    const update = useCrudMutation({
        mutationFn: ({
            id,
            data,
        }: {
            id: string;
            data: UpdateWorldMapData;
        }) => updateWorldMap(campaignId, id, data),
        invalidateKeys: (_d, { id }) => [
            worldKeys.maps(campaignId),
            worldKeys.map(campaignId, id),
        ],
        errorText: t('saveMap'),
    });

    const move = useCrudMutation({
        mutationFn: ({
            id,
            parentMarkerId,
        }: {
            id: string;
            parentMarkerId: string;
        }) => updateWorldMap(campaignId, id, { parentMarkerId }),
        invalidateKeys: [
            worldKeys.maps(campaignId),
            worldKeys.mapAll(campaignId),
        ],
        onError: (e) => {
            const key =
                e instanceof ApiError && e.errorKey
                    ? MOVE_ERROR_KEYS[e.errorKey]
                    : undefined;

            notify(key ? tErrors(key) : t('saveMap'));
        },
    });

    const remove = useCrudMutation({
        mutationFn: (id: string) => deleteWorldMap(campaignId, id),
        invalidateKeys: [
            worldKeys.maps(campaignId),
            worldKeys.mapAll(campaignId),
        ],
        errorText: t('deleteMap'),
    });

    return { create, update, move, remove };
}
