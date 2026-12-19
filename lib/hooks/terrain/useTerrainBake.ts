'use client';

import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { terrainKeys } from './keys';

import { postTerrainBake, uploadTerrainImage, uploadTerrainMask } from '@/lib/api/terrain';
import { battleMapKeys } from '@/lib/hooks/battle-maps/keys';
import { worldKeys } from '@/lib/hooks/world/keys';
import { bakeAnimMask, bakeTerrainImage } from '@/lib/utils/canvas/terrain/bake';
import type { TerrainRenderer } from '@/lib/utils/canvas/terrain/renderer';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainArtRecord, TerrainOwnerRef } from '@/types/terrain';

export type TerrainBakePhase = 'idle' | 'baking' | 'uploading' | 'error';

interface BakeArgs {
    ref: TerrainOwnerRef;
    record: TerrainArtRecord;
    renderer: TerrainRenderer;
    masks: MaskSet;
}

export function useTerrainBake(initialRef: TerrainOwnerRef | null) {
    const queryClient = useQueryClient();

    const [phase, setPhase] = useState<TerrainBakePhase>('idle');

    const last = useRef<BakeArgs | null>(null);

    const run = async (args: BakeArgs): Promise<boolean> => {
        const { ref, record, renderer, masks } = args;

        const { scene } = record;

        if (!scene) return false;

        last.current = args;

        try {
            setPhase('baking');

            const baked = await bakeTerrainImage({ renderer, scene, masks });

            const anim = await bakeAnimMask(scene, masks, renderer.settlementTopAlpha());

            setPhase('uploading');

            const bakedUrl = await uploadTerrainImage(ref, baked.blob);

            const animUrl = anim ? await uploadTerrainMask(ref, anim) : undefined;

            const result = await postTerrainBake(ref, {
                sceneVersion: record.sceneVersion,
                bakedUrl,
                ...(animUrl ? { animUrl } : {}),
                width: baked.w,
                height: baked.h,
            });

            if (!result.stale) {
                queryClient.setQueryData(terrainKeys.scene(ref), result.record);

                const queryKey =
                    ref.kind === 'battle'
                        ? battleMapKeys.all(ref.campaignId)
                        : worldKeys.mapAll(ref.campaignId);

                void queryClient.invalidateQueries({ queryKey });

                if (ref.kind === 'world')
                    void queryClient.invalidateQueries({
                        queryKey: worldKeys.maps(ref.campaignId),
                    });
            }

            setPhase('idle');

            return true;
        } catch {
            setPhase('error');

            return false;
        }
    };

    const bake = (
        record: TerrainArtRecord,
        renderer: TerrainRenderer,
        masks: MaskSet,
        owner?: TerrainOwnerRef
    ) => {
        const ref = owner ?? initialRef;

        return ref ? run({ ref, record, renderer, masks }) : Promise.resolve(false);
    };

    const retry = async () => (last.current ? run(last.current) : false);

    return { bake, phase, retry };
}
