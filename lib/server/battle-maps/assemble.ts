import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { chunkKey } from '@/lib/utils/battle/map-storage/chunk-key';
import {
    decodeEdges,
    type EdgeChunks,
} from '@/lib/utils/battle/map-storage/edge-chunks';
import type { TileLayerChunks } from '@/lib/utils/battle/tiles/derive';
import type { BattleMapFull } from '@/types/maps/battle-map';

export type MapGeometry = Pick<BattleMapFull, 'map' | 'walls' | 'bars'>;

const CACHE_LIMIT = 32;

const cache = new Map<string, MapGeometry>();

const tiles = new Map<string, TileLayerChunks>();

export const chunksToRecord = (
    rows: { cx: number; cy: number; data: string }[]
): EdgeChunks =>
    Object.fromEntries(rows.map((c) => [chunkKey(c.cx, c.cy), c.data]));

export const recordToChunkRows = (chunks: EdgeChunks) =>
    Object.entries(chunks).map(([key, data]) => {
        const [cx, cy] = key.split(':').map(Number);

        return { cx, cy, data };
    });

export function assembleGeometry(
    header: MapGeometry['map'],
    chunks: EdgeChunks
): MapGeometry {
    const { walls, bars } = decodeEdges(
        chunks,
        header.cols,
        header.rows,
        gridOf(header)
    );

    return { map: header, walls, bars };
}

/** (mapId, version) is immutable, so what was read of it can be shared. */
function memoByVersion<T>(store: Map<string, T>) {
    return async (
        mapId: string,
        version: number,
        load: () => Promise<T | null>
    ): Promise<T | null> => {
        const key = `${mapId}:${version}`;

        const hit = store.get(key);

        if (hit) {
            store.delete(key);
            store.set(key, hit);

            return hit;
        }

        const value = await load();

        if (!value) return null;

        store.set(key, value);

        if (store.size > CACHE_LIMIT) {
            const oldest = store.keys().next().value;

            if (oldest !== undefined) store.delete(oldest);
        }

        return value;
    };
}

export const memoGeometry = memoByVersion(cache);

export const memoTiles = memoByVersion(tiles);

export const clearGeometryCache = () => {
    cache.clear();
    tiles.clear();
};
