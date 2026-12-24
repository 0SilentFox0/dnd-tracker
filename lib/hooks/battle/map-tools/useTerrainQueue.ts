'use client';

import { type RefObject, useCallback, useRef, useState } from 'react';

import { enqueue } from '@/lib/hooks/battle/map-tools/terrain-brush';
import type { MapTerrainData, MapTerrainResponse } from '@/types/api';

export interface TerrainSink {
    mutate: (data: MapTerrainData) => Promise<MapTerrainResponse | undefined>;
    onSkipped?: (count: number) => void;
}

const EMPTY: ReadonlySet<string> = new Set();

/** Terrain strokes go out one at a time; `pending` holds the cells that the server has not answered for. */
export function useTerrainQueue(sink: RefObject<TerrainSink>) {
    const [pending, setPending] = useState<ReadonlySet<string>>(EMPTY);

    const queue = useRef<MapTerrainData[]>([]);

    const inFlight = useRef<MapTerrainData | null>(null);

    const syncPending = useCallback(() => {
        const all = [inFlight.current, ...queue.current].flatMap(
            (d) => d?.cells ?? []
        );

        setPending(all.length > 0 ? new Set(all) : EMPTY);
    }, []);

    // one request at a time: parallel strokes would read the same battle version and hit 409
    const drain = useCallback(async () => {
        if (inFlight.current) return;

        for (
            let next = queue.current.shift();
            next;
            next = queue.current.shift()
        ) {
            inFlight.current = next;
            syncPending();

            try {
                const res = await sink.current.mutate(next);

                if (res?.skipped?.length)
                    sink.current.onSkipped?.(res.skipped.length);
            } catch {
                // useBattleAction already showed the error
            }
        }

        inFlight.current = null;
        syncPending();
    }, [sink, syncPending]);

    const push = useCallback(
        (data: MapTerrainData) => {
            enqueue(queue.current, data);
            syncPending();
            void drain();
        },
        [drain, syncPending]
    );

    return { pending, push };
}
