'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { CHUNK_SIDE, chunkKey } from '@/lib/utils/battle/map-storage/chunk-key';
import type { TileLayerChunks } from '@/lib/utils/battle/tiles/derive';
import { diffTileChunks, type TileChunkPatch } from '@/lib/utils/battle/tiles/diff';
import { decodeTileChunk } from '@/lib/utils/battle/tiles/rle';
import type { TileLayer } from '@/lib/utils/battle/tiles/types';

export const ACTIVE_LAYER = 'objects' satisfies TileLayer;

export type ObjectPatch = TileChunkPatch & { layer: typeof ACTIVE_LAYER };

interface Size {
    cols: number;
    rows: number;
}

export const chunkInside = ({ cx, cy }: { cx: number; cy: number }, { cols, rows }: Size) =>
    cx * CHUNK_SIDE < cols && cy * CHUNK_SIDE < rows;

function patchedChunks(
    base: Readonly<Record<string, Uint16Array>> = {},
    patches: readonly ObjectPatch[]
) {
    const next = { ...base };

    for (const { cx, cy, data } of patches)
        if (data === null) delete next[chunkKey(cx, cy)];
        else next[chunkKey(cx, cy)] = decodeTileChunk(data);

    return next;
}

/** What differs from the stored objects, and what a save moves there; `onAllSaved` runs when nothing changed meanwhile. */
export function useObjectChanges({
    stored,
    chunks,
    mapSize: { cols, rows },
    onAllSaved,
}: {
    stored: TileLayerChunks;
    chunks: TileLayerChunks;
    mapSize: Size;
    onAllSaved(): void;
}) {
    const [base, setBase] = useState(stored);

    const chunksRef = useRef(chunks);

    useEffect(() => {
        chunksRef.current = chunks;
    }, [chunks]);

    // the server refuses the whole save for one chunk outside the map
    const dirtyPatches = useMemo<ObjectPatch[]>(
        () =>
            diffTileChunks(ACTIVE_LAYER, base[ACTIVE_LAYER] ?? {}, chunks[ACTIVE_LAYER] ?? {})
                .filter((patch) => chunkInside(patch, { cols, rows }))
                .map((patch) => ({ ...patch, layer: ACTIVE_LAYER })),
        [base, chunks, cols, rows]
    );

    const acceptSaved = useCallback(
        (patches: readonly ObjectPatch[]) => {
            setBase((last) => ({
                ...last,
                [ACTIVE_LAYER]: patchedChunks(last[ACTIVE_LAYER], patches),
            }));

            if (chunksRef.current === chunks) onAllSaved();
        },
        [chunks, onAllSaved]
    );

    return { dirtyPatches, isDirty: dirtyPatches.length > 0, acceptSaved };
}
