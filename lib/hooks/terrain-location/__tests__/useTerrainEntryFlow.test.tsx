// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useTerrainEntryFlow } from '../useTerrainEntryFlow';

import { getTerrainScene } from '@/lib/api/terrain';
import { createWorldMap, uploadWorldMapImage } from '@/lib/api/world';

vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useConfirm: () => vi.fn(async () => true),
}));
vi.mock('@/lib/api/terrain', () => ({ getTerrainScene: vi.fn(), fetchMaskBlob: vi.fn() }));
vi.mock('@/lib/api/world', () => ({
    createWorldMap: vi.fn(),
    uploadWorldMapImage: vi.fn(),
    discardWorldMapUpload: vi.fn(),
}));
vi.mock('@/lib/utils/canvas/terrain/placeholder', () => ({
    placeholderMapBlob: vi.fn(async () => new Blob(['p'])),
}));
vi.mock('@/lib/utils/canvas/terrain/load-masks', () => ({ loadMaskSet: vi.fn(async () => null) }));

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getTerrainScene).mockResolvedValue({ scene: null, sceneVersion: 0 } as never);
    vi.mocked(uploadWorldMapImage).mockResolvedValue('https://cdn/p.webp');
    vi.mocked(createWorldMap).mockResolvedValue({ id: 'new-map' } as never);
});

describe('useTerrainEntryFlow', () => {
    it('a non-nested map attached to a marker opens in world mode and creates under that marker', async () => {
        const { result } = renderHook(
            () =>
                useTerrainEntryFlow({
                    nested: false,
                    campaignId: 'c1',
                    defaultName: 'Map',
                    name: 'Isle',
                    parentMarkerId: 'mk',
                }),
            { wrapper }
        );

        await act(() => result.current.open('paint'));

        const props = result.current.flow.editorProps;

        expect(props?.initialScene.mode).toBe('world');

        await act(async () => {
            await props?.mount.ensureOwner?.();
        });

        expect(createWorldMap).toHaveBeenCalledWith('c1', expect.objectContaining({ parentMarkerId: 'mk' }));
    });
});
