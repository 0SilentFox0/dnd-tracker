import { encodeFloors, type FloorChunks } from '../floors';
import { emptyScene } from '../scene';

import { cellKey } from '@/lib/utils/battle/grid/geometry';
import {
    CHUNK_CELLS,
    CHUNK_SIDE,
    chunkKey,
} from '@/lib/utils/battle/map-storage/chunk-key';
import type {
    MapArtLight,
    MapArtOpening,
    MapArtScene,
    MapArtStamp,
} from '@/types/maps/battle-map';

export interface GenDraft {
    cols: number;
    rows: number;
    /** row-major (y * cols + x), 0 = unset */
    floor: Uint16Array;
    stamps: MapArtStamp[];
    lights: MapArtLight[];
    /** cell keys scatter must not use: road, water, later sites */
    keepClear: Set<string>;
    /** edge key -> wall material id */
    walls: Record<string, string>;
    openings: Record<string, MapArtOpening>;
    /** cell keys of the road band, for sites that front onto it */
    road: Set<string>;
    /** orientation of a band river, so the road can cross it instead of following it */
    riverHorizontal: boolean | null;
    /** stamp id -> keep priority; connectivity frees lower priorities first (absent = 0) */
    keep: Map<string, number>;
}

export function createDraft(dims: { cols: number; rows: number }): GenDraft {
    return {
        cols: dims.cols,
        rows: dims.rows,
        floor: new Uint16Array(dims.cols * dims.rows),
        stamps: [],
        lights: [],
        keepClear: new Set(),
        walls: {},
        openings: {},
        road: new Set(),
        riverHorizontal: null,
        keep: new Map(),
    };
}

export const cellAt = (d: GenDraft, x: number, y: number): number =>
    y * d.cols + x;

export const inDraft = (d: GenDraft, x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < d.cols && y < d.rows;

export const keyAt = (x: number, y: number): string => cellKey({ x, y });

export const freeAt = (d: GenDraft, x: number, y: number): boolean =>
    inDraft(d, x, y) && !d.keepClear.has(keyAt(x, y));

function floorChunks(d: GenDraft): FloorChunks {
    const chunks: FloorChunks = {};

    for (let y = 0; y < d.rows; y++)
        for (let x = 0; x < d.cols; x++) {
            const code = d.floor[cellAt(d, x, y)];

            if (!code) continue;

            const key = chunkKey(Math.floor(x / CHUNK_SIDE), Math.floor(y / CHUNK_SIDE));

            const chunk = (chunks[key] ??= new Uint16Array(CHUNK_CELLS));

            chunk[(y % CHUNK_SIDE) * CHUNK_SIDE + (x % CHUNK_SIDE)] = code;
        }

    return chunks;
}

export function draftToScene(
    d: GenDraft,
    ambient: MapArtScene['ambient']
): MapArtScene {
    return {
        ...emptyScene(),
        floors: encodeFloors(floorChunks(d)),
        walls: d.walls,
        openings: d.openings,
        stamps: d.stamps,
        lights: d.lights,
        ambient,
    };
}
