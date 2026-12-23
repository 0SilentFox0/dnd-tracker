// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useTerrainSave } from '../useTerrainSave';

import { ApiError } from '@/lib/api/client';
import { putTerrainScene, uploadTerrainMask } from '@/lib/api/terrain';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainOwnerRef, TerrainScene } from '@/types/terrain';

vi.mock('@/lib/api/terrain', () => ({
    putTerrainScene: vi.fn(),
    uploadTerrainMask: vi.fn(),
}));

vi.mock('@/lib/utils/canvas/terrain/png', () => ({
    encodeMaskPng: vi.fn(async () => new Blob(['x'], { type: 'image/png' })),
    maskKey: vi.fn(async (d: Uint8ClampedArray) => `k${d[0]}`),
}));

const ref: TerrainOwnerRef = { kind: 'world', campaignId: 'c', mapId: 'm' };

const scene = (masks: string[]) => ({ masks }) as unknown as TerrainScene;

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

const record = { sceneVersion: 2 };

describe('useTerrainSave', () => {
    beforeEach(() => {
        vi.mocked(putTerrainScene).mockReset().mockResolvedValue(record as never);
        vi.mocked(uploadTerrainMask).mockReset().mockResolvedValue('new-url');
    });

    it('uploads only dirty masks and keeps existing urls', async () => {
        const masks = createMaskSet(2, 2, 2);

        const { result } = renderHook(() => useTerrainSave(ref), { wrapper });

        await act(() =>
            result.current.save({
                scene: scene(['old0', 'old1']),
                masks,
                dirtyMasks: new Set([1]),
            })
        );

        expect(uploadTerrainMask).toHaveBeenCalledTimes(1);

        expect(vi.mocked(putTerrainScene).mock.calls[0][1].scene.masks).toEqual([
            'old0',
            'new-url',
        ]);
    });

    it('does not re-upload an identical mask on a second save', async () => {
        const masks = createMaskSet(2, 2, 1);

        const { result } = renderHook(() => useTerrainSave(ref), { wrapper });

        const input = { scene: scene([]), masks, dirtyMasks: new Set([0]) };

        await act(() => result.current.save(input));
        await act(() => result.current.save(input));

        expect(uploadTerrainMask).toHaveBeenCalledTimes(1);
    });

    it('flags a conflict on 409', async () => {
        vi.mocked(putTerrainScene).mockRejectedValue(
            new ApiError('conflict', 409, '/x')
        );

        const { result } = renderHook(() => useTerrainSave(ref), { wrapper });

        await act(async () => {
            await result.current
                .save({
                    scene: scene(['a']),
                    masks: createMaskSet(2, 2, 1),
                    dirtyMasks: new Set(),
                })
                .catch(() => undefined);
        });

        expect(result.current.conflict).toBe(true);
    });

    it('expects the opened version, then its own last one, whatever the cache holds', async () => {
        const client = new QueryClient();

        const { result } = renderHook(() => useTerrainSave(ref, 5), {
            wrapper: ({ children }: { children: ReactNode }) => (
                <QueryClientProvider client={client}>{children}</QueryClientProvider>
            ),
        });

        const run = () =>
            act(() => result.current.save({ scene: scene(['a']), masks: createMaskSet(2, 2, 1), dirtyMasks: new Set() }));

        vi.mocked(putTerrainScene)
            .mockResolvedValueOnce({ sceneVersion: 6 } as never)
            .mockRejectedValueOnce(new ApiError('conflict', 409, '/x'));

        client.setQueryData(['terrain', 'world', 'c', 'm'], { sceneVersion: 8 });
        await run();

        client.setQueryData(['terrain', 'world', 'c', 'm'], { sceneVersion: 9 });
        await expect(async () => run()).rejects.toThrow('conflict');

        client.removeQueries();
        await run();

        expect(vi.mocked(putTerrainScene).mock.calls.map((call) => call[1].expectedSceneVersion)).toEqual([5, 6, 6]);
    });

    it('invalidates battle-map queries after a battle save', async () => {
        const client = new QueryClient();

        const spy = vi.spyOn(client, 'invalidateQueries');

        const battleRef: TerrainOwnerRef = { kind: 'battle', campaignId: 'c', mapId: 'm' };

        const { result } = renderHook(() => useTerrainSave(battleRef), {
            wrapper: ({ children }: { children: ReactNode }) => (
                <QueryClientProvider client={client}>{children}</QueryClientProvider>
            ),
        });

        await act(() =>
            result.current.save({
                scene: scene([]),
                masks: createMaskSet(2, 2, 1),
                dirtyMasks: new Set(),
                battleSave: {} as never,
            })
        );

        expect(spy).toHaveBeenCalledWith({ queryKey: ['battle-maps', 'c'] });
    });

    it('drops cached uploads the server released, so undo to old content re-uploads', async () => {
        vi.mocked(uploadTerrainMask)
            .mockReset()
            .mockResolvedValueOnce('u1')
            .mockResolvedValueOnce('u2')
            .mockResolvedValueOnce('u3');

        const masks = createMaskSet(2, 2, 1);

        const { result } = renderHook(() => useTerrainSave(ref), { wrapper });

        const dirty = new Set([0]);

        const run = () =>
            act(() => result.current.save({ scene: scene([]), masks, dirtyMasks: dirty }));

        await run();

        masks.data[0][0] = 9;
        dirty.add(0);

        await run();

        masks.data[0][0] = 0;
        dirty.add(0);

        await run();

        expect(uploadTerrainMask).toHaveBeenCalledTimes(3);
        expect(vi.mocked(putTerrainScene).mock.calls[2][1].scene.masks).toEqual(['u3']);
        expect(dirty.size).toBe(0);
    });

    it('a new session with an empty draft uploads every mask even after an earlier save', async () => {
        const masks = createMaskSet(2, 2, 2);

        masks.data[0][0] = 1;
        masks.data[1][0] = 2;

        const { result } = renderHook(() => useTerrainSave(ref), { wrapper });

        await act(() =>
            result.current.save({ scene: scene(['u0', 'u1']), masks, dirtyMasks: new Set() })
        );

        expect(uploadTerrainMask).not.toHaveBeenCalled();

        const { result: fresh } = renderHook(() => useTerrainSave(ref), { wrapper });

        await act(() => fresh.current.save({ scene: scene([]), masks, dirtyMasks: new Set() }));

        expect(uploadTerrainMask).toHaveBeenCalledTimes(2);
    });

    it('uploads a mask touched during the request with the next save', async () => {
        const masks = createMaskSet(2, 2, 2);

        const dirtyMasks = new Set([0]);

        vi.mocked(uploadTerrainMask).mockResolvedValueOnce('first').mockResolvedValueOnce('second');

        vi.mocked(putTerrainScene).mockImplementationOnce(async () => {
            masks.data[0][0] = 7;
            dirtyMasks.add(0);

            return record as never;
        });

        const { result } = renderHook(() => useTerrainSave(ref), { wrapper });

        const run = () =>
            act(() => result.current.save({ scene: scene(['old0', 'old1']), masks, dirtyMasks }));

        await run();

        expect([...dirtyMasks]).toEqual([0]);

        await run();

        expect(vi.mocked(putTerrainScene).mock.calls.map((call) => call[1].scene.masks)).toEqual([
            ['first', 'old1'],
            ['second', 'old1'],
        ]);
        expect(dirtyMasks.size).toBe(0);
    });

    it('keeps every mark after a failed request, including the ones made during it', async () => {
        const dirtyMasks = new Set([0]);

        vi.mocked(putTerrainScene).mockImplementationOnce(async () => {
            dirtyMasks.add(1);

            throw new Error('offline');
        });

        const { result } = renderHook(() => useTerrainSave(ref), { wrapper });

        const input = { scene: scene(['old0', 'old1', 'old2']), masks: createMaskSet(2, 2, 3), dirtyMasks };

        await act(async () => {
            await expect(result.current.save(input)).rejects.toThrow('offline');
        });

        expect([...dirtyMasks].sort()).toEqual([0, 1]);

        await act(() => result.current.save(input));

        expect(vi.mocked(putTerrainScene).mock.calls[1][1].scene.masks).toEqual(['new-url', 'new-url', 'old2']);
    });

    it('keeps the marks when an upload fails', async () => {
        const dirtyMasks = new Set([0, 1]);

        vi.mocked(uploadTerrainMask).mockRejectedValueOnce(new Error('offline'));

        const { result } = renderHook(() => useTerrainSave(ref), { wrapper });

        await act(async () => {
            await expect(
                result.current.save({ scene: scene(['a', 'b']), masks: createMaskSet(2, 2, 2), dirtyMasks })
            ).rejects.toThrow('offline');
        });

        expect([...dirtyMasks].sort()).toEqual([0, 1]);
    });
});
