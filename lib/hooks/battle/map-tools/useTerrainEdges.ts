'use client';

import {
    type RefObject,
    useCallback,
    useMemo,
    useRef,
    useState,
} from 'react';

import {
    isEdgeBrush,
    type TerrainBrushSettings,
} from '@/lib/hooks/battle/map-tools/terrain-brush';
import {
    type EdgeBatchSource,
    type EdgeSource,
    sendEdgeBatches,
    type StateEdgeSource,
} from '@/lib/hooks/battle/map-tools/terrain-edge-batches';
import type { EdgeEditing } from '@/lib/hooks/battle/map-tools/useEdgeStroke';
import { wallSet } from '@/lib/utils/battle/grid';

interface Params {
    active: boolean;
    kind: TerrainBrushSettings['kind'];
    latest: RefObject<EdgeBatchSource>;
    edgeSource?: EdgeSource;
    stateEdgeSource?: StateEdgeSource;
}

/** The edge brushes of the terrain tool: walls, bars, erasing, breaking and restoring. */
export function useTerrainEdges({
    active,
    kind,
    latest,
    edgeSource,
    stateEdgeSource,
}: Params): EdgeEditing | null {
    const edgeChain = useRef<Promise<unknown>>(Promise.resolve());

    const [inFlightEdges, setInFlightEdges] = useState<
        Array<{ add: string[]; remove: string[] }>
    >([]);

    const committed = useMemo<EdgeEditing['committed']>(
        () => ({
            add: new Set(inFlightEdges.flatMap((d) => d.add)),
            remove: new Set(inFlightEdges.flatMap((d) => d.remove)),
        }),
        [inFlightEdges]
    );

    const send = useCallback(
        (
            shown: { add: string[]; remove: string[] },
            run: () => Promise<unknown>
        ) => {
            // a single battle version: parallel strokes would hit 409
            setInFlightEdges((list) => [...list, shown]);
            edgeChain.current = edgeChain.current
                .then(run)
                .catch(() => undefined)
                .finally(() =>
                    setInFlightEdges((list) => list.filter((d) => d !== shown))
                );
        },
        []
    );

    const commitEdges = useCallback(
        (add: string[], remove: string[]) =>
            sendEdgeBatches(latest.current, { add, remove }, send),
        [latest, send]
    );

    return useMemo<EdgeEditing | null>(() => {
        if (!active || !isEdgeBrush(kind)) return null;

        if (kind === 'edge-break' || kind === 'edge-restore') {
            if (!stateEdgeSource) return null;

            const restore = kind === 'edge-restore';

            return {
                existing: restore
                    ? stateEdgeSource.removed
                    : stateEdgeSource.present,
                erase: true,
                committed,
                onCommit: commitEdges,
                ...(restore && { ghost: stateEdgeSource.removed }),
            };
        }

        if (!edgeSource) return null;

        const walls = wallSet(edgeSource.walls);

        const bars = wallSet(edgeSource.bars);

        return {
            existing:
                kind === 'edge-wall'
                    ? walls
                    : kind === 'edge-bars'
                      ? bars
                      : new Set([...walls, ...bars]),
            ...(kind === 'edge-erase' && { erase: true }),
            committed,
            onCommit: commitEdges,
        };
    }, [active, kind, edgeSource, stateEdgeSource, commitEdges, committed]);
}
