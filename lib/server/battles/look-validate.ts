import { API_ERRORS } from '@/lib/constants/api-errors';
import { isFloorCode } from '@/lib/constants/map-art/materials';
import {
    CHUNK_SIDE,
    parseChunkKey,
} from '@/lib/utils/battle/map-storage/chunk-key';
import { rejectAction } from '@/lib/utils/battle/store';
import { decodeTileChunk } from '@/lib/utils/battle/tiles/rle';
import type { BattleMapConfig, MapLight, MapLook } from '@/types/battle-grid';

type Size = Pick<BattleMapConfig, 'cols' | 'rows'>;

function assertPaint(
    paint: Record<string, string>,
    { cols, rows }: Size,
    reason: string
): void {
    for (const [key, data] of Object.entries(paint)) {
        const at = parseChunkKey(key);

        if (!at) return rejectAction(reason);

        if (at.cx * CHUNK_SIDE >= cols || at.cy * CHUNK_SIDE >= rows)
            rejectAction(reason);

        let cells: Uint16Array;

        try {
            cells = decodeTileChunk(data);
        } catch {
            return rejectAction(reason);
        }

        cells.forEach((code, i) => {
            if (!code) return;

            const x = at.cx * CHUNK_SIDE + (i % CHUNK_SIDE);

            const y = at.cy * CHUNK_SIDE + Math.floor(i / CHUNK_SIDE);

            if (!isFloorCode(code) || x >= cols || y >= rows)
                rejectAction(reason);
        });
    }
}

export function assertLightsInMap(
    map: Size,
    lights: readonly MapLight[] | undefined,
    reason: string = API_ERRORS.BATTLE_LOOK_OUTSIDE
): void {
    for (const l of lights ?? [])
        if (l.x >= map.cols || l.y >= map.rows) rejectAction(reason);
}

export function assertLookInMap(
    map: Size,
    look: MapLook | null | undefined,
    reason: string = API_ERRORS.BATTLE_LOOK_OUTSIDE
): void {
    if (!look) return;

    for (const { rect } of look.zones ?? [])
        if (rect.x + rect.w > map.cols || rect.y + rect.h > map.rows)
            rejectAction(reason);

    assertLightsInMap(map, look.lights, reason);

    if (look.paint) assertPaint(look.paint, map, reason);
}
