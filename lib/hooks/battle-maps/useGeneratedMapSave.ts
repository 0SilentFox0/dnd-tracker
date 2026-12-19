'use client';

import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { bakeAndUpload } from './map-art-editor/bakeAndUpload';
import { battleMapKeys } from './keys';
import { announceMapLibraryChange } from './mapLibrarySync';

import { discardBattleMapBackground } from '@/lib/api/battle-map-background';
import { createBattleMap, deleteBattleMap, saveMapArt } from '@/lib/api/battle-maps';
import { DEFAULT_BATTLE_MAP } from '@/lib/constants/battle';
import type { BattleMapInput } from '@/lib/schemas/battle-maps';
import { battleMapToLibraryInput } from '@/lib/utils/battle/grid';
import type { MapDims } from '@/lib/utils/battle/map-art/scene';
import { BakeError } from '@/lib/utils/canvas/map-art/bake';
import type { BattleMapBrief, MapArtScene } from '@/types/battle-map';

interface SaveInput {
    scene: MapArtScene;
    dims: MapDims;
    name: string;
}

interface SaveResult {
    brief: BattleMapBrief;
    bakeError: BakeError['code'] | null;
}

export function useGeneratedMapSave(campaignId: string) {
    const queryClient = useQueryClient();

    const [isPending, setIsPending] = useState(false);

    const inflight = useRef<Promise<SaveResult> | null>(null);

    // a hard unload mid-save would leave an empty library map (created before the bake)
    useEffect(() => {
        if (!isPending) return;

        const warn = (e: BeforeUnloadEvent) => {
            e.preventDefault();
            e.returnValue = '';
        };

        window.addEventListener('beforeunload', warn);

        return () => window.removeEventListener('beforeunload', warn);
    }, [isPending]);

    const run = async ({ scene, dims, name }: SaveInput) => {
        const header = {
            cols: dims.cols,
            rows: dims.rows,
            gridType: 'square',
            background: null,
            plainGrid: true,
            opacity: DEFAULT_BATTLE_MAP.opacity,
        } as const;

        const brief = await createBattleMap(
            campaignId,
            battleMapToLibraryInput(header, name)
        );

        let uploaded: string | undefined;

        let bakeError: BakeError['code'] | null = null;

        try {
            try {
                uploaded = (
                    await bakeAndUpload({
                        campaignId,
                        scene,
                        map: header,
                        seed: brief.id,
                    })
                ).url;
            } catch (e) {
                if (!(e instanceof BakeError)) throw e;

                bakeError = e.code;
            }

            const result = await saveMapArt(campaignId, brief.id, {
                save: {
                    name,
                    map: header as BattleMapInput['map'],
                    walls: [],
                    bars: [],
                    expectedVersion: brief.version,
                },
                scene,
                expectedSceneVersion: 0,
                ...(uploaded && { bakedUrl: uploaded }),
            });

            queryClient.setQueryData(
                battleMapKeys.art(campaignId, brief.id),
                result.art
            );

            return { brief, bakeError };
        } catch (e) {
            if (uploaded)
                await discardBattleMapBackground(campaignId, uploaded).catch(
                    () => undefined
                );

            await deleteBattleMap(campaignId, brief.id).catch(() => undefined);

            throw e;
        } finally {
            void queryClient.invalidateQueries({
                queryKey: battleMapKeys.list(campaignId),
            });
            announceMapLibraryChange(campaignId);
        }
    };

    const save = (input: SaveInput): Promise<SaveResult> => {
        if (inflight.current) return inflight.current;

        setIsPending(true);

        const promise = run(input).finally(() => {
            inflight.current = null;
            setIsPending(false);
        });

        inflight.current = promise;

        return promise;
    };

    return { save, isPending };
}
