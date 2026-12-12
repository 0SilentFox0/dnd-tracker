import { isFloorCode } from '@/lib/constants/map-art/materials';
import { CHUNK_SIDE, parseChunkKey } from '@/lib/utils/battle/map-storage/chunk-key';
import { decodeTileChunk } from '@/lib/utils/battle/tiles/rle';
import type { BattleMapConfig, MapLight, MapLook } from '@/types/battle-grid';

type Size = Pick<BattleMapConfig, 'cols' | 'rows'>;

function paintOutside(paint: Record<string, string>, { cols, rows }: Size): boolean {
    for (const [key, data] of Object.entries(paint)) {
        const at = parseChunkKey(key);

        if (!at || at.cx * CHUNK_SIDE >= cols || at.cy * CHUNK_SIDE >= rows) return true;

        let cells: Uint16Array;

        try {
            cells = decodeTileChunk(data);
        } catch {
            return true;
        }

        for (let i = 0; i < cells.length; i++) {
            if (!cells[i]) continue;

            const x = at.cx * CHUNK_SIDE + (i % CHUNK_SIDE);

            const y = at.cy * CHUNK_SIDE + Math.floor(i / CHUNK_SIDE);

            if (!isFloorCode(cells[i]) || x >= cols || y >= rows) return true;
        }
    }

    return false;
}

export const lightsOutsideMap = (map: Size, lights: readonly MapLight[] | undefined): boolean =>
    (lights ?? []).some((l) => l.x >= map.cols || l.y >= map.rows);

export function lookOutsideMap(map: Size, look: MapLook | null | undefined): boolean {
    if (!look) return false;

    return (
        (look.zones ?? []).some(
            ({ rect }) => rect.x + rect.w > map.cols || rect.y + rect.h > map.rows
        ) ||
        lightsOutsideMap(map, look.lights) ||
        (!!look.paint && paintOutside(look.paint, map))
    );
}
