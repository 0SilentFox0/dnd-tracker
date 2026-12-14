// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    fetched: vi.fn(),
    tilesFetched: vi.fn(),
    store: {} as Record<string, unknown>,
    tiles: undefined as unknown,
    derived: new Set<string>(),
}));

vi.mock('@/lib/hooks/battle-maps', () => ({
    useBattleMap: (_c: string, id: string, enabled = true) => {
        h.fetched(id, enabled);

        return { data: enabled ? h.store[id] : undefined };
    },
    useBattleMapTiles: (
        _c: string,
        id: string | undefined,
        _v: number | undefined,
        enabled: boolean
    ) => {
        h.tilesFetched(id, enabled);

        return { data: enabled ? h.tiles : undefined };
    },
}));

vi.mock('@/lib/utils/battle/tiles/rle', () => ({
    decodeTileChunk: (data: string) => data,
}));
vi.mock('@/lib/utils/battle/tiles/derive', () => ({
    deriveTileCells: () => ({ blocked: h.derived }),
}));

import { useBattlePlacementMap } from '../useBattlePlacementMap';

import type { BattleMapConfig } from '@/types/battle-grid';

const cfg = (cols: number) => ({ cols, rows: cols }) as BattleMapConfig;

const full = (id: string, cols: number) => ({
    id,
    map: cfg(cols),
    walls: ['w'],
    bars: ['b'],
});

const run = (props: Parameters<typeof useBattlePlacementMap>[0]) =>
    renderHook((p) => useBattlePlacementMap(p), { initialProps: props });

describe('useBattlePlacementMap', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        h.store = { m1: full('m1', 5), m2: full('m2', 7) };
        h.tiles = undefined;
        h.derived = new Set();
    });

    it('uses the own map without a library pick and does not fetch', () => {
        const own = cfg(3);

        const { result } = run({
            campaignId: 'c',
            library: { selectedId: null, isLinked: false },
            own,
            initialMap: null,
        });

        expect(result.current.map).toBe(own);
        expect(h.fetched).toHaveBeenCalledWith('', false);
    });

    it('create + library pick: fetches and composes walls and bars', () => {
        const { result } = run({
            campaignId: 'c',
            library: { selectedId: 'm1', isLinked: false },
            own: null,
            initialMap: undefined,
        });

        expect(result.current.map).toMatchObject({
            cols: 5,
            walls: ['w'],
            bars: ['b'],
        });
    });

    it('edit with an unchanged link uses the initial map without fetching', () => {
        const initial = cfg(9);

        const { result } = run({
            campaignId: 'c',
            library: { selectedId: 'm1', isLinked: true },
            own: null,
            initialMap: initial,
        });

        expect(result.current.map).toBe(initial);
        expect(h.fetched).toHaveBeenCalledWith('', false);
    });

    it('edit after switching the library map uses a fresh fetch, not the stale initial', () => {
        const { result, rerender } = run({
            campaignId: 'c',
            library: { selectedId: 'm1', isLinked: true },
            own: null,
            initialMap: cfg(9),
        });

        rerender({
            campaignId: 'c',
            library: { selectedId: 'm2', isLinked: false },
            own: null,
            initialMap: cfg(9),
        });

        expect(result.current.map).toMatchObject({ cols: 7 });
        expect(h.fetched).toHaveBeenLastCalledWith('m2', true);
    });

    it('returns null until the picked map has loaded', () => {
        h.store = {};

        const { result } = run({
            campaignId: 'c',
            library: { selectedId: 'm1', isLinked: false },
            own: cfg(3),
            initialMap: null,
        });

        expect(result.current.map).toBeNull();
    });

    it('does not fetch the map or tiles until enabled', () => {
        const { result } = run({
            campaignId: 'c',
            library: { selectedId: 'm1', isLinked: false },
            own: null,
            initialMap: undefined,
            enabled: false,
        });

        expect(h.fetched).toHaveBeenCalledWith('', false);
        expect(h.tilesFetched).toHaveBeenCalledWith(undefined, false);
        expect(result.current.map).toBeNull();
    });

    it('adds tile-derived blocked cells and exposes tile render data', () => {
        h.tiles = { version: 3, chunks: { ground: { '0:0': 'x' } } };
        h.derived = new Set(['1:1']);

        const { result } = run({
            campaignId: 'c',
            library: { selectedId: 'm1', isLinked: false },
            own: null,
            initialMap: undefined,
        });

        expect(result.current.map?.blocked).toEqual(['1:1']);
        expect(result.current.tiles).toMatchObject({ mapId: 'm1', version: 3 });
    });
});
