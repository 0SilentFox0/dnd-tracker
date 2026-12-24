// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    edges: { walls: [], bars: [], doors: [] },
    tiles: {
        data: undefined as unknown,
        isPending: false,
        isError: false,
        isFetching: false,
        refetch: vi.fn(),
    },
    deriveTileCells: vi.fn(() => ({ blocked: new Set<string>() })),
}));

vi.mock('@/lib/hooks/battle-maps', () => ({
    useBattleMapEdges: () => ({
        data: h.edges,
        isPending: false,
        error: null,
        refetch: vi.fn(),
    }),
    useBattleMapTiles: () => h.tiles,
}));
vi.mock('@/lib/utils/battle/tiles/derive', () => ({
    deriveTileCells: h.deriveTileCells,
}));
vi.mock('@/lib/utils/battle/tiles/rle', () => ({
    decodeTileChunk: (data: string) => data,
}));

import { useBattleSceneMap } from '@/lib/hooks/battle/scene/useBattleSceneMap';
import type { BattleScene } from '@/types/api';

const scene = {
    status: 'ACTIVE',
    isDM: true,
    mapRef: { mapId: 'm1', version: 1 },
    map: { cols: 10, rows: 10 },
} as unknown as BattleScene;

beforeEach(() => {
    h.deriveTileCells.mockClear();
    h.tiles.refetch.mockClear();
});

describe('useBattleSceneMap tiles', () => {
    it('returns null tiles and skips derivation when no layer has chunks', () => {
        h.tiles.data = { version: 1, chunks: { ground: {}, objects: {} } };

        const { result } = renderHook(() => useBattleSceneMap('c1', scene));

        expect(result.current.tiles).toBeNull();
        expect(h.deriveTileCells).not.toHaveBeenCalled();
    });

    it('returns tiles when at least one chunk exists', () => {
        h.tiles.data = { version: 2, chunks: { ground: { '0:0': 'abc' } } };

        const { result } = renderHook(() => useBattleSceneMap('c1', scene));

        expect(result.current.tiles?.version).toBe(2);
        expect(h.deriveTileCells).toHaveBeenCalled();
    });

    it('a player asks for the tiles again when the DM opens more of the fog', () => {
        const under = (mode: string, revealed: number[][], isDM = false) =>
            ({
                ...scene,
                isDM,
                mapState: {
                    removedEdges: [],
                    doors: {},
                    fog: { mode, revealed, visionRadius: 8 },
                },
            }) as unknown as BattleScene;

        h.tiles.data = {
            version: 1,
            chunks: {},
            fogged: { blocked: ['3:3'] },
        };

        const { result, rerender } = renderHook(
            ({ battle }) => useBattleSceneMap('c1', battle),
            { initialProps: { battle: under('reveal', []) } }
        );

        expect(h.tiles.refetch).not.toHaveBeenCalled();
        expect(result.current.battle?.map?.blocked).toEqual(['3:3']);

        rerender({ battle: under('reveal', [[1, 1, 4]]) });
        expect(h.tiles.refetch).toHaveBeenCalledTimes(1);

        rerender({ battle: under('off', [[1, 1, 4]]) });
        expect(h.tiles.refetch).toHaveBeenCalledTimes(2);
    });

    it('tiles that came whole are not asked for again', () => {
        const under = (revealed: number[][]) =>
            ({
                ...scene,
                isDM: false,
                mapState: {
                    removedEdges: [],
                    doors: {},
                    fog: { mode: 'reveal', revealed, visionRadius: 8 },
                },
            }) as unknown as BattleScene;

        h.tiles.data = { version: 1, chunks: {} };

        const { rerender } = renderHook(
            ({ battle }) => useBattleSceneMap('c1', battle),
            { initialProps: { battle: under([]) } }
        );

        rerender({ battle: under([[1, 1, 4]]) });
        expect(h.tiles.refetch).not.toHaveBeenCalled();
    });
});
