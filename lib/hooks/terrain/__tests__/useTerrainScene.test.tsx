// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useTerrainScene } from '../useTerrainScene';

import { fetchMaskBlob, getTerrainScene } from '@/lib/api/terrain';
import { encodeMaskPng } from '@/lib/utils/canvas/terrain/png';
import type { TerrainOwnerRef } from '@/types/terrain';

vi.mock('@/lib/api/terrain', () => ({
    getTerrainScene: vi.fn(),
    fetchMaskBlob: vi.fn(),
}));

const ref: TerrainOwnerRef = { kind: 'world', campaignId: 'c', mapId: 'm' };

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

describe('useTerrainScene', () => {
    it('decodes the scene masks into a MaskSet', async () => {
        const data = new Uint8ClampedArray(2 * 2 * 4).map((_, i) => i * 11);

        data[3] = 0;

        const blob = await encodeMaskPng(data, 2, 2);

        vi.mocked(getTerrainScene).mockResolvedValue({
            scene: { masks: ['u1'] },
            sceneVersion: 1,
        } as never);
        vi.mocked(fetchMaskBlob).mockResolvedValue(blob);

        const { result } = renderHook(() => useTerrainScene(ref), { wrapper });

        await waitFor(() => expect(result.current.masks).not.toBeNull());

        expect(result.current.masks?.w).toBe(2);
        expect(Array.from(result.current.masks?.data[0] ?? [])).toEqual(Array.from(data));
        expect(fetchMaskBlob).toHaveBeenCalledWith('u1');
    });

    it('has no masks for a record without a scene', async () => {
        vi.mocked(getTerrainScene).mockResolvedValue({ scene: null, sceneVersion: 0 } as never);

        const { result } = renderHook(() => useTerrainScene(ref), { wrapper });

        await waitFor(() => expect(result.current.isLoading).toBe(false));

        expect(result.current.masks).toBeNull();
    });
});
