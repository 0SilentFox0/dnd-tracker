import { describe, expect, it } from 'vitest';

import { revealedTiles } from '@/lib/utils/battle/tiles/revealed-tiles';
import { decodeTileChunk, encodeTileChunk } from '@/lib/utils/battle/tiles/rle';

const chunk = (tiles: Record<number, number>) =>
    encodeTileChunk(
        Uint16Array.from({ length: 256 }, (_, i) => tiles[i] ?? 0)
    );

const at = (x: number, y: number) => y * 16 + x;

describe('revealedTiles', () => {
    it('keeps the revealed cells with one cell around them', () => {
        const cut = revealedTiles(
            { ground: { '0:0': encodeTileChunk(new Uint16Array(256).fill(7)) } },
            [[5, 5, 7]]
        );

        const cells = decodeTileChunk(cut.ground?.['0:0'] ?? '');

        const drawn = [...cells].flatMap((tile, i) => (tile ? [i] : []));

        expect(drawn).toEqual(
            [4, 5, 6].flatMap((y) => [4, 5, 6, 7].map((x) => at(x, y)))
        );
    });

    it('sends nothing of a chunk that is hidden as a whole, whatever its layer', () => {
        const cut = revealedTiles(
            {
                ground: { '0:0': chunk({ [at(1, 1)]: 3 }), '1:0': chunk({ [at(4, 4)]: 3 }) },
                objects: { '1:0': chunk({ [at(4, 4)]: 9 }) },
            },
            [[1, 1, 2]]
        );

        expect(cut).toEqual({
            ground: { '0:0': chunk({ [at(1, 1)]: 3 }) },
            objects: {},
        });
    });

    it('draws nothing before the first reveal', () => {
        expect(
            revealedTiles({ objects: { '0:0': chunk({ 0: 9 }) } }, [])
        ).toEqual({ objects: {} });
    });
});
