// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useLayerVisibility } from '../useLayerVisibility';
import { useWorldLayers } from '../useWorldLayers';

import { ApiError } from '@/lib/api/client';
import { deleteWorldLayer, setWorldLayerHeroes } from '@/lib/api/world';
import { NO_LAYER_KEY } from '@/lib/constants/campaign/world';
import { useOptionalNotify } from '@/lib/hooks/common/confirm/useNotify';
import { worldKeys } from '@/lib/hooks/world/keys';

vi.mock('@/lib/api/world', () => ({
    createWorldLayer: vi.fn(),
    updateWorldLayer: vi.fn(),
    setWorldLayerHeroes: vi.fn(),
    deleteWorldLayer: vi.fn(),
}));
vi.mock('@/lib/hooks/common/confirm/useNotify', () => ({
    useOptionalNotify: vi.fn(() => vi.fn()),
}));

let client: QueryClient;

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

beforeEach(() => {
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    vi.clearAllMocks();
});

describe('useWorldLayers', () => {
    it('remove passes the marker mode to the api', async () => {
        vi.mocked(deleteWorldLayer).mockResolvedValue({ ok: true });

        const { result } = renderHook(() => useWorldLayers('c1', 'map1'), {
            wrapper,
        });

        await act(() =>
            result.current.remove.mutateAsync({ id: 'l1', mode: 'ungroup' })
        );

        expect(deleteWorldLayer).toHaveBeenCalledWith('c1', 'l1', 'ungroup');
    });

    it('setHeroes invalidates map and view caches', async () => {
        vi.mocked(setWorldLayerHeroes).mockResolvedValue(
            {} as Awaited<ReturnType<typeof setWorldLayerHeroes>>
        );

        const spy = vi.spyOn(client, 'invalidateQueries');

        const { result } = renderHook(() => useWorldLayers('c1', 'map1'), {
            wrapper,
        });

        await act(() =>
            result.current.setHeroes.mutateAsync({ id: 'l1', heroIds: ['h1'] })
        );

        await waitFor(() => {
            const keys = spy.mock.calls.map((c) => c[0]?.queryKey);

            expect(keys).toContainEqual(worldKeys.mapAll('c1'));
            expect(keys).toContainEqual(worldKeys.viewAll('c1'));
        });
    });
});

describe('useWorldLayers.setHeroes', () => {
    it('sends quick toggles one after another, so the last list wins', async () => {
        let land = () => {};

        vi.mocked(setWorldLayerHeroes).mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    land = () => resolve({} as never);
                })
        );

        const { result } = renderHook(() => useWorldLayers('c1', 'map1'), {
            wrapper,
        });

        act(() => {
            void result.current.setHeroes.mutateOk({
                id: 'l1',
                heroIds: ['h1'],
            });
            void result.current.setHeroes.mutateOk({
                id: 'l1',
                heroIds: ['h1', 'h2'],
            });
        });

        await waitFor(() => expect(setWorldLayerHeroes).toHaveBeenCalled());
        expect(setWorldLayerHeroes).toHaveBeenCalledTimes(1);

        await act(async () => land());

        await waitFor(() =>
            expect(setWorldLayerHeroes).toHaveBeenCalledTimes(2)
        );
    });
});

describe('useLayerVisibility', () => {
    it('toggles a layer and treats the null layer as always shown', () => {
        const { result } = renderHook(() => useLayerVisibility(['a', 'b']));

        expect(result.current.isShown('a')).toBe(true);

        act(() => result.current.toggle('a'));

        expect(result.current.hidden.has('a')).toBe(true);
        expect(result.current.isShown('a')).toBe(false);
        expect(result.current.isShown('b')).toBe(true);
        expect(result.current.isShown(null)).toBe(true);

        act(() => result.current.toggle('a'));

        expect(result.current.isShown('a')).toBe(true);
    });

    it('hides and shows unlayered markers through NO_LAYER_KEY and keeps the key when layers change', () => {
        const { result, rerender } = renderHook(
            ({ ids }) => useLayerVisibility(ids),
            { initialProps: { ids: ['a'] } }
        );

        act(() => result.current.toggle(NO_LAYER_KEY));

        expect(result.current.isShown(null)).toBe(false);
        expect(result.current.isShown('a')).toBe(true);

        rerender({ ids: ['a', 'b'] });
        rerender({ ids: ['b'] });

        expect(result.current.hidden.has(NO_LAYER_KEY)).toBe(true);

        act(() => result.current.toggle(NO_LAYER_KEY));

        expect(result.current.isShown(null)).toBe(true);
    });

    it('shows unlayered markers when there are no layers', () => {
        const { result, rerender } = renderHook(
            ({ ids }) => useLayerVisibility(ids),
            { initialProps: { ids: ['a'] } }
        );

        act(() => result.current.toggle(NO_LAYER_KEY));

        rerender({ ids: [] });

        expect(result.current.hidden.size).toBe(0);
        expect(result.current.isShown(null)).toBe(true);
    });

    it('remove explains a 409 conflict, not the generic text', async () => {
        const notify = vi.fn();

        vi.mocked(useOptionalNotify).mockReturnValue(notify);
        vi.mocked(deleteWorldLayer).mockRejectedValue(
            new ApiError(
                'x',
                409,
                '/api/x',
                undefined,
                'errors.worldLayerHasMarkers'
            )
        );

        const { result } = renderHook(() => useWorldLayers('c1', 'map1'), {
            wrapper,
        });

        await act(async () => {
            await result.current.remove.mutateOk({ id: 'l1', mode: 'delete' });
        });

        expect(notify).toHaveBeenCalledWith(
            expect.stringContaining('deleteLayerNested')
        );
    });
});
