'use client';

import { useMemo } from 'react';

import { useMapMutations } from './useMapMutations';

import { useWorldLayers } from '@/lib/hooks/world/layers/useWorldLayers';
import { useMarkerMutations } from '@/lib/hooks/world/markers/useMarkerMutations';

type EditorMutation = {
    isPending: boolean;
    mutate: unknown;
    mutateAsync: unknown;
    mutateOk: unknown;
};

/** useMutation answers with a new object every render: only what the editor reads is kept */
function useStable<T extends EditorMutation>({
    isPending,
    mutate,
    mutateAsync,
    mutateOk,
}: T): Pick<T, keyof EditorMutation> {
    return useMemo(
        () => ({ isPending, mutate, mutateAsync, mutateOk }),
        [isPending, mutate, mutateAsync, mutateOk]
    );
}

export function useWorldEditor(campaignId: string, mapId: string | null) {
    const maps = useMapMutations(campaignId, mapId);

    const createMap = useStable(maps.create);

    const updateMap = useStable(maps.update);

    const moveMap = useStable(maps.move);

    const removeMap = useStable(maps.remove);

    const markers = useMarkerMutations(campaignId, mapId);

    const createMarker = useStable(markers.create);

    const updateMarker = useStable(markers.update);

    const removeMarker = useStable(markers.remove);

    const layerOps = useWorldLayers(campaignId, mapId ?? '');

    const layerCreate = useStable(layerOps.create);

    const layerUpdate = useStable(layerOps.update);

    const layerSetHeroes = useStable(layerOps.setHeroes);

    const layerRemove = useStable(layerOps.remove);

    const layers = useMemo(
        () => ({
            create: layerCreate,
            update: layerUpdate,
            setHeroes: layerSetHeroes,
            remove: layerRemove,
        }),
        [layerCreate, layerUpdate, layerSetHeroes, layerRemove]
    );

    return useMemo(
        () => ({
            map: {
                create: createMap,
                update: updateMap,
                move: moveMap,
                remove: removeMap,
            },
            marker: {
                create: createMarker,
                update: updateMarker,
                remove: removeMarker,
            },
            layers,
            isPending: [
                createMap,
                updateMap,
                moveMap,
                removeMap,
                createMarker,
                updateMarker,
                removeMarker,
            ].some((m) => m.isPending),
        }),
        [
            createMap,
            updateMap,
            moveMap,
            removeMap,
            createMarker,
            updateMarker,
            removeMarker,
            layers,
        ]
    );
}
