// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useBattleTerrainInitial } from '../useBattleTerrainInitial';

import { getBattleMap, getMapArt } from '@/lib/api/battle-maps';
import { fetchMaskBlob, getTerrainScene } from '@/lib/api/terrain';
import { emptyScene as emptyArt } from '@/lib/utils/battle/map-art/scene';
import { encodeMaskPng } from '@/lib/utils/canvas/terrain/bake/png';
import { emptyScene } from '@/lib/utils/terrain/scene';

vi.mock('@/lib/api/terrain', () => ({ getTerrainScene: vi.fn(), fetchMaskBlob: vi.fn() }));

vi.mock('@/lib/api/battle-maps', () => ({ getBattleMap: vi.fn(), getMapArt: vi.fn() }));

const args = { campaignId: 'c', mapId: 'm' };

const map = (over: Record<string, unknown> = {}) =>
    ({
        id: 'm',
        name: 'Cave',
        version: 6,
        map: { cols: 2, rows: 2, background: 'https://cdn/photo.webp', opacity: 1, ...over },
        walls: ['0:0:e'],
        bars: [],
    }) as never;

const lava = (w = 32, h = 32) => ({ ...emptyScene('battle', { w, h }, 'color', 1, 'grass'), materials: ['lava'], masks: ['u1'] });

const render = () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    return { client, ...renderHook(() => useBattleTerrainInitial(args), { wrapper }) };
};

describe('useBattleTerrainInitial', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        vi.mocked(getBattleMap).mockResolvedValue(map());
    });

    it('decodes the stored masks and takes the version from the same record', async () => {
        const data = new Uint8ClampedArray(2 * 2 * 4).map((_, i) => i * 11);

        data[3] = 0;

        vi.mocked(getTerrainScene).mockResolvedValue({ scene: lava(), sceneVersion: 4 } as never);
        vi.mocked(fetchMaskBlob).mockResolvedValue(await encodeMaskPng(data, 2, 2));

        const { result } = render();

        await waitFor(() => expect(result.current.initial).not.toBeNull());

        expect(result.current.initial?.sceneVersion).toBe(4);
        expect(result.current.initial?.masks?.w).toBe(2);
        expect(Array.from(result.current.initial?.masks?.data[0] ?? [])).toEqual(Array.from(data));
        expect(fetchMaskBlob).toHaveBeenCalledWith('u1');
        expect(getMapArt).not.toHaveBeenCalled();
    });

    it('stays ready when a forced refetch fails', async () => {
        vi.mocked(getTerrainScene).mockResolvedValueOnce({
            scene: emptyScene('battle', { w: 32, h: 32 }, 'color', 1, 'grass'),
            sceneVersion: 1,
        } as never);

        const { client, result } = render();

        await waitFor(() => expect(result.current.initial).not.toBeNull());

        vi.mocked(getTerrainScene).mockRejectedValue(new Error('offline'));
        await act(() => client.invalidateQueries());

        expect(result.current.initial?.sceneVersion).toBe(1);
    });

    it.each([
        ['masks', () => vi.mocked(fetchMaskBlob).mockRejectedValue(new Error('404'))],
        ['legacy art', () => vi.mocked(getMapArt).mockRejectedValue(new Error('offline'))],
        ['map', () => vi.mocked(getBattleMap).mockRejectedValue(new Error('offline'))],
    ])('reports an error when the %s cannot be loaded', async (what, fail) => {
        const scene = what === 'masks' ? lava() : null;

        vi.mocked(getTerrainScene).mockResolvedValue({ scene, sceneVersion: 1 } as never);
        fail();

        const { result } = render();

        await waitFor(() => expect(result.current.error).toBe(true));

        expect(result.current.initial).toBeNull();
    });

    const open = async () => {
        const { result } = render();

        return waitFor(() => {
            if (!result.current.initial) throw new Error('not loaded');

            return result.current.initial;
        });
    };

    it('a map with a picture opens with its walls, and nothing to save yet', async () => {
        vi.mocked(getTerrainScene).mockResolvedValue({ scene: null, sceneVersion: 0 } as never);
        vi.mocked(getMapArt).mockResolvedValue({ scene: null } as never);

        const initial = await open();

        expect(Object.keys(initial.scene.battle?.walls ?? {})).toEqual(['0:0:e']);
        expect(initial).toMatchObject({ map: { version: 6, own: false }, startDirty: false, grid: 'square' });
    });

    it('map art opens converted and can be saved at once', async () => {
        vi.mocked(getTerrainScene).mockResolvedValue({ scene: null, sceneVersion: 0 } as never);
        vi.mocked(getMapArt).mockResolvedValue({ scene: { ...emptyArt(), walls: { '1:0:s': 'brick' } } } as never);

        const initial = await open();

        expect(initial.scene.battle?.walls).toEqual({ '1:0:s': 'brick' });
        expect(initial).toMatchObject({ map: { version: 6, own: false }, startDirty: true });
    });

    it.each([
        ['the picture is of the stored scene', 4, false],
        ['the last bake failed', 3, true],
        ['nothing was ever baked', null, true],
    ])('says whether the bake is still to do: %s', async (_name, bakedSceneVersion, bakePending) => {
        vi.mocked(getTerrainScene).mockResolvedValue({ scene: lava(), sceneVersion: 4, bakedSceneVersion } as never);
        vi.mocked(fetchMaskBlob).mockResolvedValue(await encodeMaskPng(new Uint8ClampedArray(32 * 32 * 4), 32, 32));

        expect(await open()).toMatchObject({ bakePending, startDirty: false });
    });

    it('terrain painted before the map grew is fitted to it and waits for a save', async () => {
        vi.mocked(getBattleMap).mockResolvedValue(map({ cols: 5 }));
        vi.mocked(getTerrainScene).mockResolvedValue({ scene: lava(), sceneVersion: 4 } as never);
        vi.mocked(fetchMaskBlob).mockResolvedValue(await encodeMaskPng(new Uint8ClampedArray(32 * 32 * 4), 32, 32));

        const initial = await open();

        expect(initial.scene.battle).toMatchObject({ cols: 5, rows: 2 });
        expect([initial.masks.w, initial.masks.h]).toEqual([80, 32]);
        expect(initial).toMatchObject({ map: { version: 6, own: true }, startDirty: true, bakePending: false });
    });

    it('objects turned the wrong way by an old conversion are put right and wait for a save', async () => {
        const stamps = [{ t: 'legacy:altar', v: 0, x: 8, y: 8, s: 1, r: 90 }];

        vi.mocked(getTerrainScene).mockResolvedValue({
            scene: { ...lava(), materials: [], masks: [], stamps },
            sceneVersion: 4,
            bakedSceneVersion: 3,
        } as never);

        const initial = await open();

        expect(initial.scene.stamps).toEqual([{ ...stamps[0], r: Math.PI / 2 }]);
        expect(initial).toMatchObject({ startDirty: true, bakePending: false });
    });

    it('loads again after a failure', async () => {
        vi.mocked(getBattleMap).mockRejectedValueOnce(new Error('offline'));
        vi.mocked(getTerrainScene).mockResolvedValue({ scene: null, sceneVersion: 0 } as never);
        vi.mocked(getMapArt).mockResolvedValue({ scene: null } as never);

        const { result } = render();

        await waitFor(() => expect(result.current.error).toBe(true));
        act(() => result.current.retry());
        await waitFor(() => expect(result.current.initial).not.toBeNull());
    });
});
