import { edited, type OpHandler } from './maze-op-types';

import { isFloorCode } from '@/lib/constants/map-art/materials';
import { CHUNK_SIDE } from '@/lib/utils/battle/map-storage/chunk-key';
import { parseChunkKey } from '@/lib/utils/battle/map-storage/chunk-key';
import { MAZE_TEXTS } from '@/lib/utils/battle/modes/maze/texts';
import { rejectAction } from '@/lib/utils/battle/store';
import { decodeTileChunk } from '@/lib/utils/battle/tiles/rle';
import type { MazeConfig } from '@/types/battle-grid';

function assertPaint(paint: Record<string, string>, cols: number, rows: number): void {
    for (const [key, data] of Object.entries(paint)) {
        const at = parseChunkKey(key);

        if (!at) return rejectAction(MAZE_TEXTS.zoneOutside);

        if ( at.cx * CHUNK_SIDE >= cols || at.cy * CHUNK_SIDE >= rows)
            rejectAction(MAZE_TEXTS.zoneOutside);

        let cells: Uint16Array;

        try {
            cells = decodeTileChunk(data);
        } catch {
            return rejectAction(MAZE_TEXTS.zoneOutside);
        }

        cells.forEach((code, i) => {
            if (!code) return;

            const x = at.cx * CHUNK_SIDE + (i % CHUNK_SIDE);

            const y = at.cy * CHUNK_SIDE + Math.floor(i / CHUNK_SIDE);

            if (!isFloorCode(code) || x >= cols || y >= rows)
                rejectAction(MAZE_TEXTS.zoneOutside);
        });
    }
}

export const look: OpHandler<'look'> = (ctx, { map, grid }, body) => {
    for (const { rect } of body.look?.zones ?? [])
        if (rect.x + rect.w > map.cols || rect.y + rect.h > map.rows)
            rejectAction(MAZE_TEXTS.zoneOutside);

    for (const l of body.look?.lights ?? [])
        if (l.x >= map.cols || l.y >= map.rows)
            rejectAction(MAZE_TEXTS.zoneOutside);

    if (body.look?.paint) assertPaint(body.look.paint, map.cols, map.rows);

    const maze: MazeConfig = { ...grid.maze, look: body.look ?? undefined };

    if (!body.look) delete maze.look;

    return edited(ctx, map, maze);
};
