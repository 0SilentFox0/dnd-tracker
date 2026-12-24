'use client';

import { useCallback, useState } from 'react';

interface Options {
    mapId: string | null;
    initialSelectedId?: string;
}

interface MarkerState {
    id: string | null;
    seen: string | undefined;
}

interface EnemyState {
    id: string | null;
    mapId: string | null;
}

/** Selected marker / enemy pin: a newly passed initialSelectedId wins, a pin of another map is forgotten. */
export function useWorldSelection({ mapId, initialSelectedId }: Options) {
    const [marker, setMarker] = useState<MarkerState>({
        id: initialSelectedId ?? null,
        seen: initialSelectedId,
    });

    const [enemy, setEnemy] = useState<EnemyState>({ id: null, mapId });

    if (marker.seen !== initialSelectedId)
        setMarker({
            id: initialSelectedId ?? marker.id,
            seen: initialSelectedId,
        });

    if (enemy.mapId !== mapId) setEnemy({ id: null, mapId });

    const select = useCallback(
        (id: string | null) => setMarker((s) => ({ ...s, id })),
        []
    );

    const setEnemyId = useCallback(
        (id: string | null) => setEnemy((s) => ({ ...s, id })),
        []
    );

    return {
        marker: { id: marker.id, select },
        enemy: { id: enemy.id, set: setEnemyId },
    };
}
