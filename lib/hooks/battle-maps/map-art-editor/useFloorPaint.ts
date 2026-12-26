'use client';

import { useCallback, useRef } from 'react';

import type { EditorCore } from './types';

import {
    applyFloorStroke,
    decodeFloors,
    encodeFloors,
    type FloorChunks,
} from '@/lib/utils/battle/map-art';
import type { TileEditTool } from '@/lib/utils/battle/tiles/edit';
import type { GridPoint } from '@/types/battle/grid';
import type { MapArtScene } from '@/types/maps/battle-map';

export interface FloorStroke {
    points: readonly GridPoint[];
    code: number;
    brushSize: number;
    tool: TileEditTool;
}

/** Returns the scene itself when the stroke changes nothing. Decoded floors are kept per scene. */
export function useFloorPaint(mapRef: EditorCore['mapRef']) {
    const cache = useRef(new WeakMap<MapArtScene, FloorChunks>());

    return useCallback(
        (base: MapArtScene, stroke: FloorStroke): MapArtScene => {
            let chunks = cache.current.get(base);

            if (!chunks) {
                chunks = decodeFloors(base.floors);
                cache.current.set(base, chunks);
            }

            const result = applyFloorStroke({
                ...stroke,
                chunks,
                map: mapRef.current,
            });

            if (result.changes.length === 0) return base;

            const next = { ...base, floors: encodeFloors(result.chunks) };

            cache.current.set(next, result.chunks);

            return next;
        },
        [mapRef]
    );
}
