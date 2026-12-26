// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { bakeAndUpload } from '../map-art-editor/bakeAndUpload';
import { useGeneratedMapSave } from '../useGeneratedMapSave';

import { discardBattleMapBackground } from '@/lib/api/battle-map-background';
import { createBattleMap, deleteBattleMap, saveMapArt } from '@/lib/api/battle-maps';
import { ApiError } from '@/lib/api/client';
import { announceMapLibraryChange } from '@/lib/hooks/battle-maps/library/sync';
import { emptyScene } from '@/lib/utils/battle/map-art';
import { BakeError } from '@/lib/utils/canvas/map-art/bake';

vi.mock('@/lib/api/battle-maps', () => ({
    createBattleMap: vi.fn(),
    deleteBattleMap: vi.fn(),
    saveMapArt: vi.fn(),
    getBattleMaps: vi.fn(),
}));
vi.mock('@/lib/api/battle-map-background', () => ({
    discardBattleMapBackground: vi.fn(async () => undefined),
}));
vi.mock('@/lib/hooks/battle-maps/library/sync', () => ({ announceMapLibraryChange: vi.fn() }));
vi.mock('../map-art-editor/bakeAndUpload', () => ({ bakeAndUpload: vi.fn() }));

const input = {
    scene: emptyScene(),
    dims: { cols: 12, rows: 9, gridType: 'square' as const },
    name: 'Forest 12x9',
};

const header = {
    cols: 12,
    rows: 9,
    gridType: 'square',
    background: null,
    plainGrid: true,
    opacity: 0.35,
};

const failure = async (
    save: (i: typeof input) => Promise<unknown>
): Promise<unknown> => {
    let error: unknown;

    await act(async () => {
        error = await save(input).catch((e: unknown) => e);
    });

    return error;
};

const setup = () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    const invalidate = vi.spyOn(client, 'invalidateQueries');

    return { ...renderHook(() => useGeneratedMapSave('c1'), { wrapper }), invalidate };
};

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createBattleMap).mockResolvedValue({ id: 'm1', version: 1 } as never);
    vi.mocked(deleteBattleMap).mockResolvedValue({ success: true });
    vi.mocked(bakeAndUpload).mockResolvedValue({
        url: 'https://cdn.test/b.webp',
        stats: { ms: 1, cellPx: 64, bytes: 1 },
    });
    vi.mocked(saveMapArt).mockResolvedValue({ brief: { id: 'm1' }, art: {}, patch: {} } as never);
});

describe('useGeneratedMapSave', () => {
    it('creates, bakes and saves the art with the created version', async () => {
        const { result } = setup();

        const saved = await act(() => result.current.save(input));

        expect(saved).toMatchObject({ brief: { id: 'm1' }, bakeError: null });
        expect(createBattleMap).toHaveBeenCalledWith(
            'c1',
            expect.objectContaining({ name: 'Forest 12x9', map: header })
        );
        expect(bakeAndUpload).toHaveBeenCalledWith(
            expect.objectContaining({ campaignId: 'c1', scene: input.scene, seed: 'm1' })
        );
        expect(saveMapArt).toHaveBeenCalledWith('c1', 'm1', {
            save: { name: 'Forest 12x9', map: header, walls: [], bars: [], expectedVersion: 1 },
            scene: input.scene,
            expectedSceneVersion: 0,
            bakedUrl: 'https://cdn.test/b.webp',
        });
    });

    it('saves without a bake when baking fails', async () => {
        vi.mocked(bakeAndUpload).mockRejectedValue(new BakeError('too-large'));

        const { result } = setup();

        const saved = await act(() => result.current.save(input));

        expect(saved).toMatchObject({ bakeError: 'too-large' });
        expect(saveMapArt).toHaveBeenCalledWith(
            'c1',
            'm1',
            expect.not.objectContaining({ bakedUrl: expect.anything() })
        );
        expect(deleteBattleMap).not.toHaveBeenCalled();
    });

    it('removes the created map and the upload when the art save fails', async () => {
        vi.mocked(saveMapArt).mockRejectedValue(new ApiError('conflict', 409, '/api'));

        const { result } = setup();

        expect(await failure(result.current.save)).toBeInstanceOf(ApiError);
        expect(discardBattleMapBackground).toHaveBeenCalledWith('c1', 'https://cdn.test/b.webp');
        expect(deleteBattleMap).toHaveBeenCalledWith('c1', 'm1');
    });

    it('leaves the upload to the sweep when the answer got lost: the map may be saved with it', async () => {
        vi.mocked(saveMapArt).mockRejectedValue(new TypeError('Failed to fetch'));

        const { result } = setup();

        expect(await failure(result.current.save)).toBeInstanceOf(TypeError);
        expect(discardBattleMapBackground).not.toHaveBeenCalled();
        expect(deleteBattleMap).toHaveBeenCalledWith('c1', 'm1');
    });

    it('refreshes the library list once after a successful save', async () => {
        const { result, invalidate } = setup();

        await act(() => result.current.save(input));

        expect(invalidate).toHaveBeenCalledTimes(1);
        expect(invalidate).toHaveBeenCalledWith({ queryKey: ['battle-maps', 'c1', 'list'] });
        expect(announceMapLibraryChange).toHaveBeenCalledTimes(1);
    });

    it('refreshes the library list once after a rollback', async () => {
        vi.mocked(saveMapArt).mockRejectedValue(new ApiError('conflict', 409, '/api'));

        const { result, invalidate } = setup();

        await failure(result.current.save);

        expect(invalidate).toHaveBeenCalledTimes(1);
        expect(announceMapLibraryChange).toHaveBeenCalledTimes(1);
    });

    it('deletes nothing when create itself fails', async () => {
        vi.mocked(createBattleMap).mockRejectedValue(new Error('nope'));

        const { result } = setup();

        expect(await failure(result.current.save)).toMatchObject({ message: 'nope' });

        expect(deleteBattleMap).not.toHaveBeenCalled();
        expect(discardBattleMapBackground).not.toHaveBeenCalled();
    });

    it('runs one save for a double submit', async () => {
        const { result } = setup();

        await act(async () => {
            await Promise.all([result.current.save(input), result.current.save(input)]);
        });

        expect(createBattleMap).toHaveBeenCalledTimes(1);
        expect(saveMapArt).toHaveBeenCalledTimes(1);
    });

    it('blocks a page unload only while the save is running', async () => {
        let release: (v: unknown) => void = () => undefined;

        vi.mocked(createBattleMap).mockReturnValue(
            new Promise((r) => (release = r)) as never
        );

        const { result } = setup();

        const unload = () => {
            const e = new Event('beforeunload', { cancelable: true });

            window.dispatchEvent(e);

            return e.defaultPrevented && (e as BeforeUnloadEvent).returnValue === '';
        };

        expect(unload()).toBe(false);

        let pending: Promise<unknown> = Promise.resolve();

        await act(async () => {
            pending = result.current.save(input);
        });

        expect(unload()).toBe(true);

        await act(async () => {
            release({ id: 'm1', version: 1 });
            await pending;
        });

        expect(unload()).toBe(false);
    });
});
