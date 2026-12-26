'use client';

import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';

import { discardUploads, isRefused } from './discard-uploads';

import { postTerrainBake, uploadTerrainImage, uploadTerrainMask } from '@/lib/api/terrain';
import { battleMapKeys } from '@/lib/hooks/battle-maps/keys';
import { terrainKeys } from '@/lib/hooks/terrain/keys';
import { worldKeys } from '@/lib/hooks/world/keys';
import { bakeMap } from '@/lib/utils/canvas/terrain/bake/map';
import type { TerrainRenderer } from '@/lib/utils/canvas/terrain/renderer';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainArtRecord, TerrainOwnerRef } from '@/types/maps/terrain';

export type TerrainBakePhase = 'idle' | 'baking' | 'uploading' | 'error';

interface BakeArgs {
    ref: TerrainOwnerRef;
    record: Pick<TerrainArtRecord, 'scene' | 'sceneVersion'>;
    masks: MaskSet;
}

/**
 * A null `renderer` (its context is lost) fails the bake, so it can be retried once there is one again.
 * `pending` is a stored scene whose bake failed before this session: it starts as failed, with the retry at hand.
 */
export function useTerrainBake(initialRef: TerrainOwnerRef | null, pending: Omit<BakeArgs, 'ref'> | null = null) {
    const north = useTranslations('terrain.location')('compassNorth');

    const queryClient = useQueryClient();

    const [phase, setPhase] = useState<TerrainBakePhase>(initialRef && pending ? 'error' : 'idle');

    const last = useRef<BakeArgs | null>(initialRef && pending && { ref: initialRef, ...pending });

    const run = async (args: BakeArgs, renderer: TerrainRenderer | null): Promise<boolean> => {
        const { ref, record, masks } = args;

        const { scene } = record;

        if (!scene) return false;

        last.current = args;

        if (!renderer) {
            setPhase('error');

            return false;
        }

        const uploads: string[] = [];

        let sent = false;

        try {
            setPhase('baking');

            const { image: baked, anim } = await bakeMap({ scene, masks, labels: { north } }, renderer);

            setPhase('uploading');

            const bakedUrl = await uploadTerrainImage(ref, baked.blob);

            uploads.push(bakedUrl);

            const animUrl = anim ? await uploadTerrainMask(ref, anim) : undefined;

            if (animUrl) uploads.push(animUrl);

            sent = true;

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
        } catch (error) {
            setPhase('error');

            if (ref.kind === 'battle' && (!sent || isRefused(error))) void discardUploads(ref.campaignId, uploads);

            return false;
        }
    };

    const bake = (
        record: TerrainArtRecord,
        renderer: TerrainRenderer | null,
        masks: MaskSet,
        owner?: TerrainOwnerRef
    ) => {
        const ref = owner ?? initialRef;

        return ref ? run({ ref, record, masks }, renderer) : Promise.resolve(false);
    };

    /** Takes the renderer of now: the one that failed may have lost its context. */
    const retry = async (renderer: TerrainRenderer | null) => (last.current ? run(last.current, renderer) : false);

    return { bake, phase, retry };
}
