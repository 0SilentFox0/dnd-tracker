import { revealedHas, type RevealedRuns } from '@/lib/utils/battle/fog/revealed-runs';
import { CHUNK_SIDE, parseChunkKey } from '@/lib/utils/battle/map-storage/chunk-key';
import { decodeTileChunk, encodeTileChunk } from '@/lib/utils/battle/tiles/rle';
import type { TileLayer } from '@/lib/utils/battle/tiles/types';

type EncodedTiles = Partial<Record<TileLayer, Record<string, string>>>;

/** One cell more than revealed: the edge of a tile depends on its neighbours, and a 2x2 object is stored in its corner cell. */
const RING = [-1, 0, 1];

const isDrawn = (revealed: RevealedRuns, x: number, y: number) =>
    RING.some((dy) => RING.some((dx) => revealedHas(revealed, x + dx, y + dy)));

function cutChunk(data: string, cx: number, cy: number, revealed: RevealedRuns) {
    const cells = decodeTileChunk(data).slice();

    cells.forEach((tile, i) => {
        const x = cx * CHUNK_SIDE + (i % CHUNK_SIDE);

        const y = cy * CHUNK_SIDE + Math.floor(i / CHUNK_SIDE);

        if (tile && !isDrawn(revealed, x, y)) cells[i] = 0;
    });

    return cells.some(Boolean) ? encodeTileChunk(cells) : null;
}

/** The tiles without the cells the DM has not revealed */
export function revealedTiles(
    tiles: EncodedTiles,
    revealed: RevealedRuns
): EncodedTiles {
    return Object.fromEntries(
        Object.entries(tiles).map(([layer, chunks]) => [
            layer,
            Object.fromEntries(
                Object.entries(chunks).flatMap(([key, data]) => {
                    const at = parseChunkKey(key);

                    const cut = at && cutChunk(data, at.cx, at.cy, revealed);

                    return cut ? [[key, cut]] : [];
                })
            ),
        ])
    );
}
