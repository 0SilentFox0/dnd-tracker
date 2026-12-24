'use client';

import { useMemo } from 'react';

import { useMapMutations } from './useMapMutations';
import { useMarkerMutations } from './useMarkerMutations';
import { useWorldLayers } from './useWorldLayers';

type Settled = {
    status: string;
    mutate: unknown;
    mutateAsync: unknown;
    mutateOk: unknown;
};

function useStable<T extends Settled>(m: T): T {
    // eslint-disable-next-line react-hooks/exhaustive-deps -- m is a fresh object every render; status plus the stable callbacks cover every state change consumers read
    return useMemo(() => m, [m.status, m.mutate, m.mutateAsync, m.mutateOk]);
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
