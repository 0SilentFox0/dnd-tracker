import type { Prisma } from '@prisma/client';

import { recordToChunkRows } from '../assemble';

import { API_ERRORS } from '@/lib/constants/api-errors';
import type { BattleMapInput } from '@/lib/schemas/maps/battle-maps';
import { backgroundOf } from '@/lib/server/battle-maps/background-cleanup';
import { ContentError } from '@/lib/server/content/errors';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { isPreviewSafeBackground } from '@/lib/utils/battle/grid/map/editor';
import { chunkKey } from '@/lib/utils/battle/map-storage/chunk-key';
import {
    type EdgeChunks,
    EMPTY_EDGE_CHUNK,
    encodeEdges,
} from '@/lib/utils/battle/map-storage/edge-chunks';
import { withoutEdges } from '@/lib/utils/battle/map-storage/persisted-map';
import { isTileLayer, type TileLayer } from '@/lib/utils/battle/tiles/types';
import { toInputJsonObject } from '@/lib/utils/common/records/json';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { BattleMapBrief, BattleMapFull } from '@/types/maps/battle-map';

export type Header = BattleMapFull['map'];

export type OwnedBattleMap = BattleMapFull & { campaignId: string };

export const thumbOf = (header: unknown) => {
    const background = backgroundOf(header);

    return isPreviewSafeBackground(background) ? background : null;
};

export const toBrief = (r: {
    id: string;
    name: string;
    cols: number;
    rows: number;
    mapVersion: number;
    updatedAt: Date;
    header?: unknown;
}): BattleMapBrief => ({
    id: r.id,
    name: r.name,
    cols: r.cols,
    rows: r.rows,
    version: r.mapVersion,
    updatedAt: r.updatedAt.toISOString(),
    thumb: thumbOf(r.header),
});

export const payloadOf = (input: BattleMapInput) => {
    const header = withoutEdges(input.map as BattleMapConfig);

    const chunks = encodeEdges(input, header.cols, header.rows, gridOf(header));

    return {
        header,
        chunks,
        headerJson: toInputJsonObject(header),
        payloadJson: toInputJsonObject({ header, chunks, tileLayers: {} }),
    };
};

export function tileLayersFromRows(
    rows: readonly { cx: number; cy: number; tileLayers: unknown }[]
) {
    const snapshot: Record<string, Partial<Record<TileLayer, string>>> = {};

    for (const row of rows) {
        if (
            !row.tileLayers ||
            typeof row.tileLayers !== 'object' ||
            Array.isArray(row.tileLayers)
        )
            continue;

        const layers: Partial<Record<TileLayer, string>> = {};

        for (const [layer, data] of Object.entries(row.tileLayers))
            if (isTileLayer(layer) && typeof data === 'string')
                layers[layer] = data;

        if (Object.keys(layers).length)
            snapshot[chunkKey(row.cx, row.cy)] = layers;
    }

    return snapshot;
}

export type TileSnapshot = ReturnType<typeof tileLayersFromRows>;

/** Tile layers ride on the edge chunk rows; a chunk with tiles but no edges still needs a row. */
export function chunkRowsWithTiles(chunks: EdgeChunks, tileLayers: TileSnapshot) {
    const rows = new Map<
        string,
        Omit<Prisma.BattleMapChunkCreateManyInput, 'mapId'>
    >(
        recordToChunkRows(chunks).map((chunk) => [
            chunkKey(chunk.cx, chunk.cy),
            chunk,
        ])
    );

    for (const [key, layers] of Object.entries(tileLayers)) {
        const [cx, cy] = key.split(':').map(Number);

        rows.set(key, {
            ...(rows.get(key) ?? { cx, cy, data: EMPTY_EDGE_CHUNK }),
            tileLayers: layers,
        });
    }

    return [...rows.values()];
}

export const conflict = () => new ContentError(API_ERRORS.BATTLE_MAP_CONFLICT, 409);

export const plain = (v: unknown) => JSON.parse(JSON.stringify(v)) as unknown;

export type Released = {
    campaignId: string;
    urls: (string | null | undefined)[];
};
