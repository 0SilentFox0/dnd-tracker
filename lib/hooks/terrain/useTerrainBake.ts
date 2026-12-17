'use client';

import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { terrainKeys } from './keys';

import { postTerrainBake, uploadTerrainImage } from '@/lib/api/terrain';
import { bakeAnimMask, bakeTerrainImage } from '@/lib/utils/canvas/terrain/bake';
import type { TerrainRenderer } from '@/lib/utils/canvas/terrain/renderer';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainArtRecord, TerrainOwnerRef } from '@/types/terrain';

export type TerrainBakePhase = 'idle' | 'baking' | 'uploading' | 'error';

interface BakeArgs {
    record: TerrainArtRecord;
    renderer: TerrainRenderer;
    masks: MaskSet;
}

export function useTerrainBake(ref: TerrainOwnerRef) {
    const queryClient = useQueryClient();

    const [phase, setPhase] = useState<TerrainBakePhase>('idle');

    const last = useRef<BakeArgs | null>(null);

    const run = async (args: BakeArgs): Promise<boolean> => {
        const { record, renderer, masks } = args;

        const { scene } = record;

        if (!scene) return false;

        last.current = args;

        try {
            setPhase('baking');

            const baked = await bakeTerrainImage({ renderer, scene, masks });

            const anim = await bakeAnimMask(scene, masks);

            setPhase('uploading');

            const bakedUrl = await uploadTerrainImage(ref, baked.blob);

            const animUrl = anim ? await uploadTerrainImage(ref, anim) : undefined;

            const result = await postTerrainBake(ref, {
                sceneVersion: record.sceneVersion,
                bakedUrl,
                ...(animUrl ? { animUrl } : {}),
                width: baked.w,
                height: baked.h,
            });

            if (!result.stale)
                queryClient.setQueryData(terrainKeys.scene(ref), result.record);

            setPhase('idle');

            return true;
        } catch {
            setPhase('error');

            return false;
        }
    };

    const bake = (record: TerrainArtRecord, renderer: TerrainRenderer, masks: MaskSet) =>
        run({ record, renderer, masks });

    const retry = async () => (last.current ? run(last.current) : false);

    return { bake, phase, retry };
}
