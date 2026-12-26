// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useTerrainEntryFlow } from '../useTerrainEntryFlow';

import { getTerrainScene } from '@/lib/api/terrain';
import { createWorldMap, uploadWorldMapImage } from '@/lib/api/world';
import { loadMaskSet } from '@/lib/utils/canvas/terrain/bake/load-masks';
import { emptyWorldScene, worldMaskSet } from '@/lib/utils/terrain/world/scene';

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
vi.mock('@/lib/utils/canvas/terrain/bake/load-masks', () => ({ loadMaskSet: vi.fn(async () => null) }));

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
                    mode: 'world',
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

    it('a nested map holding a saved world scene reopens in world mode', async () => {
        const scene = emptyWorldScene({ w: 1400, h: 1000 }, 'color', 7);

        vi.mocked(getTerrainScene).mockResolvedValue({ scene, sceneVersion: 3 } as never);
        vi.mocked(loadMaskSet).mockResolvedValue(worldMaskSet(scene.size));

        const { result } = renderHook(
            () => useTerrainEntryFlow({ mode: 'location', nested: true, campaignId: 'c1', defaultName: 'Map', mapId: 'm1' }),
            { wrapper }
        );

        await act(() => result.current.open('paint'));

        expect(result.current.flow.editorProps?.mode).toBe('world');
        expect(result.current.flow.editorProps?.initialScene.mode).toBe('world');
    });

    it('a nested region opens the world generator at the region scale, a root map at the default scale', () => {
        const region = renderHook(
            () => useTerrainEntryFlow({ mode: 'world', nested: true, campaignId: 'c1', defaultName: 'Map' }),
            { wrapper }
        );

        expect(region.result.current.flow.dialog.worldScale).toBe(1);

        const root = renderHook(() => useTerrainEntryFlow({ mode: 'world', campaignId: 'c1', defaultName: 'Map' }), { wrapper });

        expect(root.result.current.flow.dialog.worldScale).toBe(3);
    });

    it('a nested settlement paints a blank location scene', async () => {
        const { result } = renderHook(
            () => useTerrainEntryFlow({ mode: 'location', nested: true, campaignId: 'c1', defaultName: 'Map' }),
            { wrapper }
        );

        await act(() => result.current.open('paint'));

        expect(result.current.flow.editorProps?.mode).toBe('location');
    });
});
