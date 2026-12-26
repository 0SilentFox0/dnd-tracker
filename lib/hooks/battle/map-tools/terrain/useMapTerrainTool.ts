'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
    DEFAULT_BRUSH,
    isEdgeBrush,
    type TerrainBrushSettings,
    terrainOfBrush,
} from '@/lib/hooks/battle/map-tools/terrain/brush';
import type {
    EdgeSource,
    StateEdgeSource,
} from '@/lib/hooks/battle/map-tools/terrain/edge-batches';
import { useTerrainEdges } from '@/lib/hooks/battle/map-tools/terrain/useTerrainEdges';
import {
    type TerrainSink,
    useTerrainQueue,
} from '@/lib/hooks/battle/map-tools/terrain/useTerrainQueue';
import { useEscape } from '@/lib/hooks/common';

export {
    type EdgeBrush,
    isEdgeBrush,
    MAX_BARRIER_ROUNDS,
    type StateBrush,
    type TerrainBrush,
} from '@/lib/hooks/battle/map-tools/terrain/brush';
export type { StateEdgeSource };

import type { EdgeEditing } from '@/lib/hooks/battle/map-tools/useEdgeStroke';
import { cellKey } from '@/lib/utils/battle/grid';
import type { GridPoint } from '@/types/battle/grid';

export interface MapTerrainTool {
    active: boolean;
    toggle(): void;
    close(): void;
    brush: TerrainBrushSettings;
    setBrush(patch: Partial<TerrainBrushSettings>): void;
    selectBrush(kind: TerrainBrushSettings['kind']): void;
    commit(cells: GridPoint[]): void;
    pending: ReadonlySet<string>;
    edges: EdgeEditing | null;
}

interface Options extends TerrainSink {
    isDM: boolean;
    onActivate?: () => void;
    edgeSource?: EdgeSource;
    stateEdgeSource?: StateEdgeSource;
}

export function useMapTerrainTool({
    isDM,
    mutate,
    onSkipped,
    onActivate,
    edgeSource,
    stateEdgeSource,
}: Options): MapTerrainTool {
    const [on, setOn] = useState(false);

    const [brush, setBrushState] = useState(DEFAULT_BRUSH);

    const setBrush = useCallback(
        (patch: Partial<TerrainBrushSettings>) =>
            setBrushState((b) => ({ ...b, ...patch })),
        []
    );

    const active = on && isDM;

    const latest = useRef({
        brush,
        mutate,
        onSkipped,
        edgeSource,
        stateEdgeSource,
    });

    useEffect(() => {
        latest.current = {
            brush,
            mutate,
            onSkipped,
            edgeSource,
            stateEdgeSource,
        };
    });

    const { pending, push } = useTerrainQueue(latest);

    const close = useCallback(() => setOn(false), []);

    const toggle = useCallback(() => {
        setOn((v) => !v);
        onActivate?.();
    }, [onActivate]);

    const selectBrush = useCallback(
        (kind: TerrainBrushSettings['kind']) => {
            setBrushState((b) => ({ ...b, kind }));

            if (!on) {
                setOn(true);
                onActivate?.();
            }
        },
        [on, onActivate]
    );

    const commit = useCallback(
        (points: GridPoint[]) => {
            const cells = [...new Set(points.map(cellKey))];

            if (cells.length === 0) return;

            const {
                kind: b,
                rounds: r,
                label: l,
                dice: d,
                damageType: t,
            } = latest.current.brush;

            if (isEdgeBrush(b)) return;

            const terrain = terrainOfBrush(b, {
                rounds: r,
                label: l,
                dice: d,
                damageType: t,
            });

            push({
                cells,
                terrain,
                ...(b === 'erase-zone' && { eraseZone: true as const }),
            });
        },
        [push]
    );

    useEscape(active, () => setOn(false), {
        target: 'window',
        observe: true,
    });

    const edges = useTerrainEdges({
        active,
        kind: brush.kind,
        latest,
        edgeSource,
        stateEdgeSource,
    });

    return useMemo(
        () => ({
            active,
            toggle,
            close,
            brush,
            setBrush,
            selectBrush,
            commit,
            pending,
            edges,
        }),
        [
            active,
            toggle,
            close,
            brush,
            setBrush,
            selectBrush,
            commit,
            pending,
            edges,
        ]
    );
}
