'use client';

import { useCallback, useEffect, useState } from 'react';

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

/** Selected marker / enemy pin; both are derived from props so a prop change never needs a setState during render. */
export function useWorldSelection({ mapId, initialSelectedId }: Options) {
    const [marker, setMarker] = useState<MarkerState>({
        id: initialSelectedId ?? null,
        seen: initialSelectedId,
    });

    const [enemy, setEnemy] = useState<EnemyState>({ id: null, mapId });

    // a newly passed initialSelectedId wins immediately; the effect below persists it
    const selectedId =
        initialSelectedId && marker.seen !== initialSelectedId
            ? initialSelectedId
            : marker.id;

    // an enemy pin of another map is never shown; the effect below forgets it for good
    const enemyId = enemy.mapId === mapId ? enemy.id : null;

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- persists the prop-derived selection above
        setMarker((s) =>
            s.seen === initialSelectedId
                ? s
                : {
                      id: initialSelectedId ?? s.id,
                      seen: initialSelectedId,
                  }
        );
    }, [initialSelectedId]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- forgets the pin of the previous map for good
        setEnemy((s) => (s.mapId === mapId ? s : { id: null, mapId }));
    }, [mapId]);

    const select = useCallback(
        (id: string | null) => setMarker((s) => ({ ...s, id })),
        []
    );

    const setEnemyId = useCallback(
        (id: string | null) => setEnemy((s) => ({ ...s, id })),
        []
    );

    return {
        marker: { id: selectedId, select },
        enemy: { id: enemyId, set: setEnemyId },
    };
}
