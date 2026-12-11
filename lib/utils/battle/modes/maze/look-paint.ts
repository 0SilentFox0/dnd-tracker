import { decodeFloors, encodeFloors, type FloorChunks } from '@/lib/utils/battle/map-art/floors';
import { CHUNK_CELLS, CHUNK_SIDE, chunkKey, parseChunkKey } from '@/lib/utils/battle/map-storage/chunk-key';
import type { GridPoint, MazeLook } from '@/types/battle-grid';

interface Dims {
    cols: number;
    rows: number;
}

interface Rect {
    x: number;
    y: number;
    w: number;
    h: number;
}

const gridCache = new WeakMap<MazeLook, (x: number, y: number) => number>();

export function lookFloorGrid(look: MazeLook): (x: number, y: number) => number {
    const cached = gridCache.get(look);

    if (cached) return cached;

    const chunks = look.paint ? decodeFloors(look.paint) : {};

    const zones = look.zones ?? [];

    const at = (x: number, y: number): number => {
        const painted = chunks[chunkKey(Math.floor(x / CHUNK_SIDE), Math.floor(y / CHUNK_SIDE))]?.[
            (y % CHUNK_SIDE) * CHUNK_SIDE + (x % CHUNK_SIDE)
        ];

        if (painted) return painted;

        for (let i = zones.length - 1; i >= 0; i--) {
            const { rect, floor } = zones[i];

            if (x >= rect.x && y >= rect.y && x < rect.x + rect.w && y < rect.y + rect.h)
                return floor;
        }

        return look.floor;
    };

    gridCache.set(look, at);

    return at;
}

function withPaint(look: MazeLook, chunks: FloorChunks): MazeLook {
    const paint = encodeFloors(chunks);

    const { paint: _old, ...rest } = look;

    return Object.keys(paint).length ? { ...rest, paint } : rest;
}

function writeCells(chunks: FloorChunks, cells: GridPoint[], code: number): void {
    for (const { x, y } of cells) {
        const key = chunkKey(Math.floor(x / CHUNK_SIDE), Math.floor(y / CHUNK_SIDE));

        const chunk = (chunks[key] ??= new Uint16Array(CHUNK_CELLS));

        chunk[(y % CHUNK_SIDE) * CHUNK_SIDE + (x % CHUNK_SIDE)] = code;
    }
}

export function paintCells(
    look: MazeLook,
    cells: GridPoint[],
    code: number,
    dims: Dims
): MazeLook {
    const chunks = decodeFloors(look.paint ?? {});

    writeCells(
        chunks,
        cells.filter((c) => c.x >= 0 && c.y >= 0 && c.x < dims.cols && c.y < dims.rows),
        code
    );

    return withPaint(look, chunks);
}

export function paintRect(look: MazeLook, rect: Rect, code: number, dims: Dims): MazeLook {
    const cells: GridPoint[] = [];

    for (let y = rect.y; y < rect.y + rect.h; y++)
        for (let x = rect.x; x < rect.x + rect.w; x++) cells.push({ x, y });

    return paintCells(look, cells, code, dims);
}

export function fitPaint(
    paint: MazeLook['paint'],
    size: number
): MazeLook['paint'] {
    if (!paint) return undefined;

    const chunks = decodeFloors(paint);

    for (const [key, cells] of Object.entries(chunks)) {
        const at = parseChunkKey(key);

        if (!at) continue;

        const { cx, cy } = at;

        for (let i = 0; i < cells.length; i++) {
            const x = cx * CHUNK_SIDE + (i % CHUNK_SIDE);

            const y = cy * CHUNK_SIDE + Math.floor(i / CHUNK_SIDE);

            if (x >= size || y >= size) cells[i] = 0;
        }
    }

    const next = encodeFloors(chunks);

    return Object.keys(next).length ? next : undefined;
}
