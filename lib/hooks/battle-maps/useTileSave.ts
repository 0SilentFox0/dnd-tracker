'use client';

import { useTranslations } from 'next-intl';
import { useMutation } from '@tanstack/react-query';

import type { MapIds, MapWrites } from './useMapWrites';
import { chunkInside, type ObjectPatch } from './useObjectChanges';
import type { useTileEditor } from './useTileEditor';
import { useWriteFailure } from './useWriteFailure';

import { patchBattleMapTiles } from '@/lib/api/battle-maps';
import { ApiError } from '@/lib/api/client';
import { useNotify } from '@/lib/hooks/common';

export function useTileSave(
    { campaignId, mapId }: MapIds,
    {
        write,
        tileEditor,
        savedSize,
    }: {
        write: MapWrites['write'];
        tileEditor: ReturnType<typeof useTileEditor>;
        savedSize: { cols: number; rows: number };
    }
) {
    const t = useTranslations('maps.editor.tiles');

    const notify = useNotify();

    const fail = useWriteFailure(campaignId);

    const { dirtyPatches, acceptSaved } = tileEditor;

    const { mutate, isPending, isError } = useMutation({
        mutationFn: (patches: ObjectPatch[]) =>
            write({
                send: ({ version, saveId }) =>
                    patchBattleMapTiles(campaignId, mapId, {
                        expectedVersion: version,
                        saveId,
                        patches,
                    }),
                accept: (saved) => {
                    acceptSaved(patches);

                    return saved;
                },
            }),
        onError: (error) => {
            if (error instanceof ApiError && error.status === 409) void fail(error);
        },
    });

    const save = () => {
        if (dirtyPatches.every((patch) => chunkInside(patch, savedSize))) mutate(dirtyPatches);
        else void notify(t('saveMapFirst'));
    };

    return { save, isPending, isError };
}
