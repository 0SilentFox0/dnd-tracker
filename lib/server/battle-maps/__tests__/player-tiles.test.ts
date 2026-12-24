import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';

const prisma = {
    battleScene: { findMany: vi.fn() },
    battleMap: { findUniqueOrThrow: vi.fn() },
    battleMapVersion: { findUnique: vi.fn() },
};

fakeModule('@/lib/db', () => ({ prisma }));

import { getPlayerTiles } from '../player-tiles';

import { TILE_BY_ID } from '@/lib/constants/tilesets/catalog';
import { decodeTileChunk, encodeTileChunk } from '@/lib/utils/battle/tiles/rle';

const block = Object.values(TILE_BY_ID).find(
    (tile) => tile?.layer === 'objects' && tile.blocks
);

const [near, far] = [2 * 16 + 2, 12 * 16 + 12];

const tileLayers = {
    '0:0': {
        objects: encodeTileChunk(
            Uint16Array.from({ length: 256 }, (_, i) =>
                i === near || i === far ? (block?.id ?? 0) : 0
            )
        ),
    },
};

const battle = (mode: string, revealed: unknown[] = []) => ({
    map: { cols: 16, rows: 16 },
    mapState: {
        removedEdges: [],
        doors: {},
        fog: { mode, revealed, visionRadius: 8 },
    },
});

const drawn = async () => {
    const tiles = await getPlayerTiles('m1', 2, ['b1']);

    const data = tiles?.chunks.objects?.['0:0'];

    return {
        fogged: tiles?.fogged,
        cells: data
            ? [...decodeTileChunk(data)].flatMap((t, i) => (t ? [i] : []))
            : [],
    };
};

beforeEach(() => {
    vi.clearAllMocks();
    prisma.battleMapVersion.findUnique.mockResolvedValue({
        payload: { tileLayers },
    });
    prisma.battleMap.findUniqueOrThrow.mockResolvedValue({ cols: 16, rows: 16 });
});

describe('getPlayerTiles', () => {
    it('a fog the DM opens by hand keeps the hidden tiles on the server, not what they block', async () => {
        prisma.battleScene.findMany.mockResolvedValue([
            battle('reveal', [[2, 2, 3]]),
        ]);

        const { cells, fogged } = await drawn();

        expect(cells).toEqual([near]);
        expect(fogged?.blocked).toEqual(
            expect.arrayContaining(['2:2', '12:12'])
        );
    });

    it.each(['off', 'vision'])('fog mode %s: all the tiles', async (mode) => {
        prisma.battleScene.findMany.mockResolvedValue([battle(mode)]);

        expect(await drawn()).toEqual({ cells: [near, far], fogged: undefined });
    });

    it('two battles on the map: a player gets what is revealed in either', async () => {
        prisma.battleScene.findMany.mockResolvedValue([
            battle('reveal', [[2, 2, 3]]),
            battle('reveal', [[12, 12, 13]]),
        ]);

        expect((await drawn()).cells).toEqual([near, far]);

        prisma.battleScene.findMany.mockResolvedValue([
            battle('reveal'),
            battle('off'),
        ]);

        expect((await drawn()).cells).toEqual([near, far]);
    });

    it('a map without tiles asks for no battle', async () => {
        prisma.battleMapVersion.findUnique.mockResolvedValue({ payload: {} });

        expect(await getPlayerTiles('m1', 2, ['b1'])).toEqual({
            version: 2,
            chunks: {},
        });
        expect(prisma.battleScene.findMany).not.toHaveBeenCalled();
    });
});
