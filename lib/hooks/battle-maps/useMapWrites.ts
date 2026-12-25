'use client';

import { useCallback, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { battleMapKeys } from './keys';
import { announceMapLibraryChange } from './mapLibrarySync';

import { isRefused } from '@/lib/hooks/terrain/discard-uploads';

export interface MapIds {
    campaignId: string;
    mapId: string;
}

interface MapVersions {
    version: number;
    sceneVersion: number;
}

export interface MapWrite<T> {
    /** `saveId` lets the server know a save it has already taken. */
    send(expected: MapVersions & { saveId: string }): Promise<T>;
    /** Puts the answer into the editor and names the versions it left. */
    accept(result: T): Partial<MapVersions>;
    /** False for a write that must not be sent again behind the user's back. */
    repeats?: boolean;
}

export type MapWrites = ReturnType<typeof useMapWrites>;

/**
 * The only holder of the versions of the open map: every save, detach and delete of its editor goes through `write`.
 * Writes run one at a time, each from the versions the one before it left. The versions never follow a refetch, so a
 * change made elsewhere stays a conflict. A save whose answer got lost is sent again, as it was, before the next write.
 */
export function useMapWrites({ campaignId, mapId }: MapIds, opened: MapVersions) {
    const queryClient = useQueryClient();

    const stored = useRef(opened);

    const queue = useRef<Promise<unknown>>(Promise.resolve());

    const lost = useRef<(() => Promise<unknown>) | null>(null);

    const announce = useCallback(() => {
        void queryClient.invalidateQueries({
            queryKey: battleMapKeys.detail(campaignId, mapId),
            refetchType: 'none',
        });
        void queryClient.invalidateQueries({
            queryKey: battleMapKeys.tiles(campaignId, mapId),
        });
        void queryClient.invalidateQueries({
            queryKey: battleMapKeys.list(campaignId),
        });
        announceMapLibraryChange(campaignId);
    }, [queryClient, campaignId, mapId]);

    const write = useCallback(
        <T>({ send, accept, repeats = true }: MapWrite<T>): Promise<T> => {
            const saveId = crypto.randomUUID();

            const attempt = async () => {
                let result: T;

                try {
                    result = await send({ ...stored.current, saveId });
                } catch (error) {
                    lost.current = repeats && !isRefused(error) ? attempt : null;

                    throw error;
                }

                lost.current = null;
                stored.current = { ...stored.current, ...accept(result) };
                announce();

                return result;
            };

            const run = queue.current.then(async () => {
                await lost.current?.().catch((error: unknown) => {
                    if (!isRefused(error)) throw error;
                });

                return attempt();
            });

            queue.current = run.catch(() => undefined);

            return run;
        },
        [announce]
    );

    return { write };
}
