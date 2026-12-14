import type { TileLayerChunks } from './derive';
import { decodeTileChunk } from './rle';
import type { TileLayer } from './types';

import { TILE_CATALOG } from '@/lib/constants/tilesets/catalog';

export const TILE_PROPERTIES = Object.fromEntries(
    TILE_CATALOG.map((tile) => [
        tile.id,
        {
            blocks: tile.blocks,
            blocksSight: tile.blocksSight,
            footprint: tile.footprint,
        },
    ])
);

export function decodeTileLayers(
    encoded: Partial<Record<TileLayer, Record<string, string>>> | undefined
): TileLayerChunks {
    if (!encoded) return {};

    return Object.fromEntries(
        Object.entries(encoded).map(([layer, chunks]) => [
            layer,
            Object.fromEntries(
                Object.entries(chunks ?? {}).map(([key, data]) => [
                    key,
                    decodeTileChunk(data),
                ])
            ),
        ])
    ) as TileLayerChunks;
}

export const hasTileChunks = (chunks: TileLayerChunks) =>
    Object.values(chunks).some((layer) => Object.keys(layer ?? {}).length > 0);
