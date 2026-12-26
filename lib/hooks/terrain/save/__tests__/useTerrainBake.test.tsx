// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useTerrainBake } from '../useTerrainBake';

import { discardBattleMapBackground } from '@/lib/api/battle-map-background';
import { ApiError } from '@/lib/api/client';
import { postTerrainBake, uploadTerrainImage, uploadTerrainMask } from '@/lib/api/terrain';
import { bakeAnimMask, bakeTerrainImage } from '@/lib/utils/canvas/terrain/bake/bake';
import type { TerrainRenderer } from '@/lib/utils/canvas/terrain/renderer';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainArtRecord, TerrainOwnerRef } from '@/types/maps/terrain';

vi.mock('@/lib/api/terrain', () => ({
    postTerrainBake: vi.fn(),
    uploadTerrainImage: vi.fn(),
    uploadTerrainMask: vi.fn(),
}));

vi.mock('@/lib/api/battle-map-background', () => ({ discardBattleMapBackground: vi.fn(async () => ({ ok: true })) }));

vi.mock('@/lib/utils/canvas/terrain/bake/bake', () => ({
    bakeTerrainImage: vi.fn(),
    bakeAnimMask: vi.fn(),
}));

const ref: TerrainOwnerRef = { kind: 'world', campaignId: 'c', mapId: 'm' };

const record = {
    scene: { materials: [] },
    sceneVersion: 3,
} as unknown as TerrainArtRecord;

const renderer = { settlementBake: () => ({ topAlpha: null, water: null }) } as unknown as TerrainRenderer;

const masks = createMaskSet(2, 2, 1);

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);

describe('useTerrainBake', () => {
    beforeEach(() => {
        vi.mocked(bakeTerrainImage)
            .mockReset()
            .mockResolvedValue({ blob: new Blob(['w']), w: 10, h: 8, step: 0 });
        vi.mocked(bakeAnimMask).mockReset().mockResolvedValue(null);
        vi.mocked(uploadTerrainImage).mockReset().mockResolvedValue('baked-url');
        vi.mocked(postTerrainBake)
            .mockReset()
            .mockResolvedValue({ stale: false, record } as never);
    });

    it('bakes, uploads and posts the result', async () => {
        const { result } = renderHook(() => useTerrainBake(ref), { wrapper });

        await act(() => result.current.bake(record, renderer, masks));

        expect(postTerrainBake).toHaveBeenCalledWith(ref, {
            sceneVersion: 3,
            bakedUrl: 'baked-url',
            width: 10,
            height: 8,
        });

        expect(result.current.phase).toBe('idle');
    });

    it('uploads the anim mask as a terrain mask, the baked image as a map image', async () => {
        vi.mocked(bakeAnimMask).mockResolvedValueOnce(new Blob(['a']));
        vi.mocked(uploadTerrainMask).mockResolvedValueOnce('anim-url');

        const { result } = renderHook(() => useTerrainBake(ref), { wrapper });

        await act(() => result.current.bake(record, renderer, masks));

        expect(uploadTerrainImage).toHaveBeenCalledTimes(1);
        expect(postTerrainBake).toHaveBeenCalledWith(
            ref,
            expect.objectContaining({ bakedUrl: 'baked-url', animUrl: 'anim-url' })
        );
    });

    it('goes to error on upload failure and retry reruns only the bake', async () => {
        vi.mocked(uploadTerrainImage).mockRejectedValueOnce(new Error('boom'));

        const { result } = renderHook(() => useTerrainBake(ref), { wrapper });

        await act(() => result.current.bake(record, renderer, masks));

        expect(result.current.phase).toBe('error');

        await act(() => result.current.retry(renderer));

        expect(bakeTerrainImage).toHaveBeenCalledTimes(2);
        expect(postTerrainBake).toHaveBeenCalledTimes(1);
        expect(result.current.phase).toBe('idle');
    });

    it('fails without a renderer and bakes the same save once there is one', async () => {
        const { result } = renderHook(() => useTerrainBake(ref), { wrapper });

        await act(async () => expect(await result.current.bake(record, null, masks)).toBe(false));

        expect(result.current.phase).toBe('error');
        expect(bakeTerrainImage).not.toHaveBeenCalled();

        await act(async () => expect(await result.current.retry(renderer)).toBe(true));

        expect(bakeTerrainImage).toHaveBeenCalledWith({ renderer, scene: record.scene, masks, encode: expect.any(Function) });
        expect(result.current.phase).toBe('idle');
    });

    it('ignores a stale response silently', async () => {
        vi.mocked(postTerrainBake).mockResolvedValue({
            stale: true,
            record,
        } as never);

        const { result } = renderHook(() => useTerrainBake(ref), { wrapper });

        await act(() => result.current.bake(record, renderer, masks));

        expect(result.current.phase).toBe('idle');
    });

    it('invalidates map queries after a fresh battle bake', async () => {
        const client = new QueryClient();

        const spy = vi.spyOn(client, 'invalidateQueries');

        const battleRef: TerrainOwnerRef = { kind: 'battle', campaignId: 'c', mapId: 'm' };

        const { result } = renderHook(() => useTerrainBake(battleRef), {
            wrapper: ({ children }: { children: ReactNode }) => (
                <QueryClientProvider client={client}>{children}</QueryClientProvider>
            ),
        });

        await act(() => result.current.bake(record, renderer, masks));

        expect(spy).toHaveBeenCalledWith({ queryKey: ['battle-maps', 'c'] });
    });

    describe('uploads of a failed bake', () => {
        const battle: TerrainOwnerRef = { kind: 'battle', campaignId: 'c', mapId: 'b' };

        const fail = async (owner: TerrainOwnerRef) => {
            vi.mocked(discardBattleMapBackground).mockClear();
            vi.mocked(bakeAnimMask).mockResolvedValue(new Blob(['a']));

            const { result } = renderHook(() => useTerrainBake(owner), { wrapper });

            await act(() => result.current.bake(record, renderer, masks));

            expect(result.current.phase).toBe('error');

            return vi.mocked(discardBattleMapBackground).mock.calls;
        };

        it.each([409, 500])('are deleted after an answer %i', async (status) => {
            vi.mocked(uploadTerrainMask).mockReset().mockResolvedValue('anim-url');
            vi.mocked(postTerrainBake).mockRejectedValue(new ApiError('no', status, '/x'));

            expect(await fail(battle)).toEqual([
                ['c', 'baked-url'],
                ['c', 'anim-url'],
            ]);
        });

        it('are deleted when the second upload fails', async () => {
            vi.mocked(uploadTerrainMask).mockReset().mockRejectedValue(new Error('offline'));

            expect(await fail(battle)).toEqual([['c', 'baked-url']]);
            expect(postTerrainBake).not.toHaveBeenCalled();
        });

        it('stay without an answer: the map may already show them', async () => {
            vi.mocked(uploadTerrainMask).mockReset().mockResolvedValue('anim-url');
            vi.mocked(postTerrainBake).mockRejectedValue(new TypeError('Failed to fetch'));

            expect(await fail(battle)).toEqual([]);
        });

        it('are left alone on a world map', async () => {
            vi.mocked(uploadTerrainMask).mockReset().mockResolvedValue('anim-url');
            vi.mocked(postTerrainBake).mockRejectedValue(new ApiError('no', 500, '/x'));

            expect(await fail(ref)).toEqual([]);
        });
    });
});
