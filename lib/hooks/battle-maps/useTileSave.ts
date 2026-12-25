'use client';

import { useTranslations } from 'next-intl';
import { useMutation } from '@tanstack/react-query';

import type { MapIds, MapWrites } from './useMapWrites';
import { chunkInside, type ObjectPatch } from './useObjectChanges';
import type { useTileEditor } from './useTileEditor';
import { useWriteFailure } from './useWriteFailure';

import { patchBattleMapTiles } from '@/lib/api/battle-maps';
import { isConflict, useNotify } from '@/lib/hooks/common';

export function useTileSave(
    { campaignId, mapId }: MapIds,
    {
        writes,
        tileEditor,
        savedSize,
    }: {
        writes: MapWrites;
        tileEditor: ReturnType<typeof useTileEditor>;
        savedSize: { cols: number; rows: number };
    }
) {
    const t = useTranslations('maps.editor.tiles');

    const notify = useNotify();

    const fail = useWriteFailure(campaignId);

    const { dirtyPatches, acceptSaved } = tileEditor;

    const { mutate, isPending, isError } = useMutation({
        mutationFn: ({ patches }: { patches: ObjectPatch[]; askOnConflict: boolean }) =>
            writes.write({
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
        onError: (error, { patches, askOnConflict }) => {
            if (!isConflict(error)) return;

            void fail(error, {
                ...(askOnConflict && {
                    overwrite: {
                        writes,
                        versions: ['version'],
                        again: () => {
                            mutate({ patches, askOnConflict: false });

                            return true;
                        },
                    },
                }),
            });
        },
    });

    const save = () => {
        if (dirtyPatches.every((patch) => chunkInside(patch, savedSize))) mutate({ patches: dirtyPatches, askOnConflict: true });
        else void notify(t('saveMapFirst'));
    };

    return { save, isPending, isError };
}
