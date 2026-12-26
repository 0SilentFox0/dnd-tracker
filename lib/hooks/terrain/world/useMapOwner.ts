import { type RefObject, useCallback, useRef } from 'react';

import { createWorldMap, discardWorldMapUpload, uploadWorldMapImage } from '@/lib/api/world';
import { placeholderMapBlob } from '@/lib/utils/canvas/terrain/placeholder';
import type { TerrainOwnerRef } from '@/types/maps/terrain';

interface NewMap {
    campaignId: string;
    /** The map that exists already. */
    mapId?: string;
    name?: string;
    defaultName: string;
    parentMarkerId?: string;
}

/** The world map a scene is saved to; a new one is created on the first save, once for every caller. */
export function useMapOwner(args: RefObject<NewMap>, size: RefObject<{ w: number; h: number }>) {
    const createdId = useRef<string | null>(null);

    const creating = useRef<Promise<TerrainOwnerRef> | null>(null);

    const ensureOwner = useCallback((): Promise<TerrainOwnerRef> => {
        const current = args.current;

        const known = current.mapId ?? createdId.current;

        if (known) return Promise.resolve({ kind: 'world', campaignId: current.campaignId, mapId: known });

        creating.current ??= (async () => {
            const scene = size.current;

            const blob = await placeholderMapBlob(scene.w, scene.h);

            const imageUrl = await uploadWorldMapImage(current.campaignId, blob, (message) => message);

            try {
                const map = await createWorldMap(current.campaignId, {
                    name: current.name?.trim() || current.defaultName,
                    imageUrl,
                    width: scene.w,
                    height: scene.h,
                    parentMarkerId: current.parentMarkerId,
                });

                createdId.current = map.id;

                return { kind: 'world' as const, campaignId: current.campaignId, mapId: map.id };
            } catch (error) {
                try {
                    await discardWorldMapUpload(current.campaignId, imageUrl);
                } catch {
                    // best effort: the orphan placeholder file stays in storage
                }

                throw error;
            }
        })().finally(() => {
            creating.current = null;
        });

        return creating.current;
    }, [args, size]);

    return {
        ensureOwner,
        /** Id of the map created here, if any. */
        created: () => createdId.current,
        /** The next save without a map creates another one. */
        forget: () => {
            createdId.current = null;
            creating.current = null;
        },
    };
}
