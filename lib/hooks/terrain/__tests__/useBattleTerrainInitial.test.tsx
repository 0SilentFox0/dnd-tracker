// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useBattleTerrainInitial } from '../useBattleTerrainInitial';

import { getMapArt } from '@/lib/api/battle-maps';
import { fetchMaskBlob, getTerrainScene } from '@/lib/api/terrain';
import { encodeMaskPng } from '@/lib/utils/canvas/terrain/png';

vi.mock('@/lib/api/terrain', () => ({ getTerrainScene: vi.fn(), fetchMaskBlob: vi.fn() }));

vi.mock('@/lib/api/battle-maps', () => ({ getMapArt: vi.fn() }));

const args = { campaignId: 'c', mapId: 'm', dims: { cols: 2, rows: 2, grid: 'square' as const } };

const render = () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    return { client, ...renderHook(() => useBattleTerrainInitial(args), { wrapper }) };
};

describe('useBattleTerrainInitial', () => {
    beforeEach(() => void vi.resetAllMocks());

    it('decodes the stored masks and takes the version from the same record', async () => {
        const data = new Uint8ClampedArray(2 * 2 * 4).map((_, i) => i * 11);

        data[3] = 0;

        vi.mocked(getTerrainScene).mockResolvedValue({
            scene: { materials: ['lava'], masks: ['u1'] },
            sceneVersion: 4,
        } as never);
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
        vi.mocked(getTerrainScene).mockResolvedValueOnce({ scene: { materials: [], masks: [] }, sceneVersion: 1 } as never);

        const { client, result } = render();

        await waitFor(() => expect(result.current.initial).not.toBeNull());

        vi.mocked(getTerrainScene).mockRejectedValue(new Error('offline'));
        await act(() => client.invalidateQueries());

        expect(result.current.initial?.sceneVersion).toBe(1);
    });

    it.each([
        ['masks', () => vi.mocked(fetchMaskBlob).mockRejectedValue(new Error('404'))],
        ['legacy art', () => vi.mocked(getMapArt).mockRejectedValue(new Error('offline'))],
    ])('reports an error when the %s cannot be loaded', async (what, fail) => {
        const scene = what === 'masks' ? { materials: ['lava'], masks: ['u1'] } : null;

        vi.mocked(getTerrainScene).mockResolvedValue({ scene, sceneVersion: 1 } as never);
        fail();

        const { result } = render();

        await waitFor(() => expect(result.current.error).toBe(true));

        expect(result.current.initial).toBeNull();
    });
});
