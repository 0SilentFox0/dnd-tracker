'use client';

import { useCallback, useMemo, useState } from 'react';

import { ACTIVE_LAYER, useObjectChanges } from './useObjectChanges';

import { TILE_CATALOG } from '@/lib/constants/tilesets/catalog';
import { useUndoStack } from '@/lib/hooks/common/forms/useUndoStack';
import type { TileLayerChunks } from '@/lib/utils/battle/tiles/derive';
import {
    applyTileChanges,
    applyTileStroke,
    tileAt,
    type TileCellChange,
    type TileEditTool,
} from '@/lib/utils/battle/tiles/edit';
import { decodeTileChunk } from '@/lib/utils/battle/tiles/rle';
import type { TileLayer } from '@/lib/utils/battle/tiles/types';
import { clamp } from '@/lib/utils/common/clamp';
import type { GridPoint } from '@/types/battle/grid';

const HISTORY_LIMIT = 100;

const FIRST_OBJECT_ID =
    TILE_CATALOG.find((tile) => tile.layer === ACTIVE_LAYER)?.id ?? 1;

function decodeChunks(
    chunks: Partial<Record<TileLayer, Record<string, string>>>
): TileLayerChunks {
    return Object.fromEntries(
        Object.entries(chunks).map(([layer, records]) => [
            layer,
            Object.fromEntries(
                Object.entries(records ?? {}).map(([key, data]) => [
                    key,
                    decodeTileChunk(data),
                ])
            ),
        ])
    ) as TileLayerChunks;
}

export function useTileEditor(input: {
    initialChunks: Partial<Record<TileLayer, Record<string, string>>>;
    version: number;
    mapSize: { cols: number; rows: number };
}) {
    const base = useMemo(
        () => decodeChunks(input.initialChunks),
        [input.initialChunks]
    );

    const [chunks, setChunks] = useState<TileLayerChunks>(base);

    const version = input.version;

    const [selectedTileId, setSelectedTile] = useState(FIRST_OBJECT_ID);

    const [tool, setTool] = useState<TileEditTool>('brush');

    const [brushSize, setBrush] = useState(1);

    const history = useUndoStack<TileCellChange[]>({ limit: HISTORY_LIMIT });

    const {
        push: pushHistory,
        undo: undoHistory,
        redo: redoHistory,
        clear: clearHistory,
    } = history;

    const saving = useObjectChanges({
        stored: base,
        chunks,
        mapSize: input.mapSize,
        onAllSaved: clearHistory,
    });

    const onStroke = useCallback(
        (points: GridPoint[]) => {
            const first = points[0];

            if (!first) return;

            if (tool === 'picker') {
                const id = tileAt(chunks, ACTIVE_LAYER, first.x, first.y);

                if (id > 0) setSelectedTile(id);

                return;
            }

            const result = applyTileStroke({
                chunks,
                layer: ACTIVE_LAYER,
                points,
                tileId: selectedTileId,
                brushSize,
                tool,
                mapSize: input.mapSize,
                grid: 'square',
            });

            if (result.changes.length === 0) return;

            setChunks(result.chunks);
            pushHistory(result.changes);
        },
        [brushSize, chunks, pushHistory, input.mapSize, selectedTileId, tool]
    );

    const undo = useCallback(() => {
        const changes = undoHistory();

        if (changes)
            setChunks((current) => applyTileChanges(current, changes, 'before'));
    }, [undoHistory]);

    const redo = useCallback(() => {
        const changes = redoHistory();

        if (changes)
            setChunks((current) => applyTileChanges(current, changes, 'after'));
    }, [redoHistory]);

    return {
        chunks,
        version,
        activeLayer: ACTIVE_LAYER,
        selectedTileId,
        setSelectedTile,
        tool,
        setTool,
        brushSize,
        setBrushSize: (size: number) =>
            setBrush(clamp(Math.round(size), 1, 3)),
        ...saving,
        canUndo: history.canUndo,
        canRedo: history.canRedo,
        onStroke,
        undo,
        redo,
    };
}
