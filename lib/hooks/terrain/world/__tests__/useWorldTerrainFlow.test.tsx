// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useWorldTerrainFlow } from '../useWorldTerrainFlow';

import { fetchMaskBlob, getTerrainScene } from '@/lib/api/terrain';
import { createWorldMap, discardWorldMapUpload, uploadWorldMapImage } from '@/lib/api/world';
import { WORLD_CHANNELS } from '@/lib/constants/terrain/world-channels';
import { loadMaskSet } from '@/lib/utils/canvas/terrain/bake/load-masks';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyScene } from '@/lib/utils/terrain/scene';
import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';

const confirmMock = vi.hoisted(() => vi.fn());

vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useConfirm: () => confirmMock,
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

const generate = vi.fn((req: { size: { w: number; h: number } }) => ({
    scene: emptyScene('world', req.size, 'color', 1, 'ocean'),
    masks: createMaskSet(8, 8, 1),
}));

beforeEach(() => {
    vi.clearAllMocks();
    confirmMock.mockResolvedValue(true);
    vi.mocked(getTerrainScene).mockResolvedValue({ scene: null, sceneVersion: 0 } as never);
    vi.mocked(uploadWorldMapImage).mockResolvedValue('https://cdn/placeholder.webp');
    vi.mocked(createWorldMap).mockResolvedValue({ id: 'new-map' } as never);
    void fetchMaskBlob;
});

describe('useWorldTerrainFlow', () => {
    it('enables Save for generated and blank sessions, not for an opened saved scene', async () => {
        const args = { campaignId: 'c1', defaultName: 'Map', mapId: 'm1', generate };

        const { result } = renderHook(() => useWorldTerrainFlow(args), { wrapper });

        await act(() => result.current.dialog.onAccept({ seed: 5, style: 'color' }));

        expect(result.current.editorProps?.mount.startDirty).toBe(true);

        act(() => result.current.editorProps?.onClose());

        const saved = emptyWorldScene({ w: 300, h: 200 }, 'color', 1);

        vi.mocked(getTerrainScene).mockResolvedValue({ scene: saved, sceneVersion: 1, bakedSceneVersion: 1 } as never);
        vi.mocked(loadMaskSet).mockResolvedValueOnce(createMaskSet(8, 8, 4));

        await act(() => result.current.open('paint'));

        expect(result.current.editorProps?.initialScene).toBe(saved);
        expect(result.current.editorProps?.mount.startDirty).toBeFalsy();
        expect(result.current.editorProps?.mount.bakePending).toBe(false);
    });

    it('a map whose last bake failed opens with the bake still to do', async () => {
        const saved = emptyWorldScene({ w: 300, h: 200 }, 'color', 1);

        vi.mocked(getTerrainScene).mockResolvedValue({ scene: saved, sceneVersion: 4, bakedSceneVersion: 3 } as never);
        vi.mocked(loadMaskSet).mockResolvedValueOnce(createMaskSet(8, 8, 4));

        const args = { campaignId: 'c1', defaultName: 'Map', mapId: 'm1', generate };

        const { result } = renderHook(() => useWorldTerrainFlow(args), { wrapper });

        await act(() => result.current.open('paint'));

        expect(result.current.editorProps?.mount).toMatchObject({ bakePending: true, startDirty: false, sceneVersion: 4 });
    });

    it('keeps the aspect of an existing map: 3:2 gives 1024x683 masks', async () => {
        const { result } = renderHook(
            () =>
                useWorldTerrainFlow({
                    campaignId: 'c1',
 defaultName: 'Map',
                    mapId: 'm1',
                    mapSize: { width: 1500, height: 1000 },
                    generate,
                }),
            { wrapper }
        );

        await act(() => result.current.open('paint'));

        const props = result.current.editorProps;

        expect(props?.initialMasks.w).toBe(1024);
        expect(props?.initialMasks.h).toBe(683);
        expect((props?.initialScene.size.w ?? 0) / (props?.initialScene.size.h ?? 1)).toBeCloseTo(1.5, 2);
        expect(props?.owner).toEqual({ kind: 'world', campaignId: 'c1', mapId: 'm1' });
    });

    it('generated drafts for an existing map use its aspect', async () => {
        const { result } = renderHook(
            () =>
                useWorldTerrainFlow({
                    campaignId: 'c1',
 defaultName: 'Map',
                    mapId: 'm1',
                    mapSize: { width: 1500, height: 1000 },
                    generate,
                }),
            { wrapper }
        );

        await act(() => result.current.dialog.onAccept({ seed: 5, style: 'color' }));

        const size = generate.mock.calls[0][0].size;

        expect(size.w / size.h).toBeCloseTo(1.5, 2);
        expect(result.current.editorProps?.initialScene.size).toEqual(size);
    });

    it('asks before a generated result replaces an existing map, and stops on decline', async () => {
        confirmMock.mockResolvedValueOnce(false);

        const { result } = renderHook(
            () =>
                useWorldTerrainFlow({
                    campaignId: 'c1',
 defaultName: 'Map',
                    mapId: 'm1',
                    mapSize: { width: 1500, height: 1000 },
                    generate,
                }),
            { wrapper }
        );

        await act(() => result.current.dialog.onAccept({ seed: 5, style: 'color' }));

        expect(confirmMock).toHaveBeenCalledTimes(1);
        expect(generate).not.toHaveBeenCalled();
        expect(result.current.editorProps).toBeNull();
    });

    it('does not ask for a brand new map', async () => {
        const { result } = renderHook(
            () => useWorldTerrainFlow({ campaignId: 'c1',
 defaultName: 'Map', name: 'W', generate }),
            { wrapper }
        );

        await act(() => result.current.dialog.onAccept({ seed: 5, style: 'ink' }));

        expect(confirmMock).not.toHaveBeenCalled();
        expect(result.current.editorProps).not.toBeNull();
    });

    it('creates the map once: repeated and concurrent ensureOwner share it', async () => {
        const { result } = renderHook(
            () => useWorldTerrainFlow({ campaignId: 'c1',
 defaultName: 'Map', name: 'World', parentMarkerId: 'mk', generate }),
            { wrapper }
        );

        await act(() => result.current.open('paint'));

        const ensure = result.current.editorProps?.mount.ensureOwner;

        if (!ensure) throw new Error('no editor');

        const [a, b] = await Promise.all([ensure(), ensure()]);

        const c = await ensure();

        expect(createWorldMap).toHaveBeenCalledTimes(1);
        expect(createWorldMap).toHaveBeenCalledWith(
            'c1',
            expect.objectContaining({ name: 'World', parentMarkerId: 'mk', imageUrl: 'https://cdn/placeholder.webp' })
        );
        expect([a, b, c].every((o) => o.mapId === 'new-map')).toBe(true);
    });

    it('a failed creation discards the placeholder and retries cleanly', async () => {
        vi.mocked(createWorldMap).mockRejectedValueOnce(new Error('boom'));

        const { result } = renderHook(
            () => useWorldTerrainFlow({ campaignId: 'c1',
 defaultName: 'Map', name: 'W', generate }),
            { wrapper }
        );

        await act(() => result.current.open('paint'));

        const ensure = result.current.editorProps?.mount.ensureOwner;

        if (!ensure) throw new Error('no editor');

        await expect(ensure()).rejects.toThrow('boom');
        expect(discardWorldMapUpload).toHaveBeenCalledWith('c1', 'https://cdn/placeholder.webp');

        await expect(ensure()).resolves.toMatchObject({ mapId: 'new-map' });
        expect(createWorldMap).toHaveBeenCalledTimes(2);
    });

    it('a second opening after close starts blank and creates its own map', async () => {
        const onClosed = vi.fn();

        const { result } = renderHook(
            () => useWorldTerrainFlow({ campaignId: 'c1',
 defaultName: 'Map', name: 'W', generate, onClosed }),
            { wrapper }
        );

        await act(() => result.current.open('paint'));
        await act(() => result.current.editorProps?.mount.ensureOwner() as Promise<unknown>);
        act(() => result.current.editorProps?.onClose());

        expect(onClosed).toHaveBeenCalledWith('new-map');

        await act(() => result.current.open('paint'));

        expect(result.current.editorProps?.owner).toBeUndefined();
        expect(getTerrainScene).not.toHaveBeenCalled();

        vi.mocked(createWorldMap).mockResolvedValueOnce({ id: 'second-map' } as never);

        let owner: unknown;

        await act(async () => {
            owner = await result.current.editorProps?.mount.ensureOwner();
        });

        expect(createWorldMap).toHaveBeenCalledTimes(2);
        expect(owner).toEqual({ kind: 'world', campaignId: 'c1', mapId: 'second-map' });
    });

    describe('a generation that takes long', () => {
        const slow = () => {
            const signals: AbortSignal[] = [];

            let finish = () => undefined as void;

            const run = vi.fn(
                (req: Parameters<typeof generate>[0], signal: AbortSignal) =>
                    new Promise<ReturnType<typeof generate>>((resolve, reject) => {
                        signals.push(signal);
                        signal.addEventListener('abort', () => reject(signal.reason));
                        finish = () => resolve(generate(req));
                    })
            );

            const view = renderHook(() => useWorldTerrainFlow({ campaignId: 'c1', defaultName: 'Map', generate: run as never }), { wrapper });

            return { ...view, signals, finish: () => finish() };
        };

        const start = async (t: ReturnType<typeof slow>) => {
            await act(() => t.result.current.open('generate'));

            let done: Promise<void> = Promise.resolve();

            await act(async () => void (done = t.result.current.dialog.onAccept({ seed: 5, style: 'color' })));

            return { done };
        };

        it('is busy from the click on, and opens the editor when it is done', async () => {
            const t = slow();

            await start(t);

            expect(t.result.current.busy).toBe(true);
            expect(t.result.current.editorProps).toBeNull();

            await act(async () => t.finish());

            expect(t.result.current.busy).toBe(false);
            expect(t.result.current.dialog.open).toBe(false);
            expect(t.result.current.editorProps?.initialScene.seed).toBe(1);
        });

        it('stops on demand: nothing opens, the dialog stays, and it can start again', async () => {
            const t = slow();

            const { done } = await start(t);

            act(() => t.result.current.dialog.onStop());

            expect(t.result.current.busy).toBe(false);
            expect(t.signals[0].aborted).toBe(true);
            await act(() => done);
            expect(t.result.current.dialog.open).toBe(true);
            expect(t.result.current.editorProps).toBeNull();

            await start(t);
            await act(async () => t.finish());

            expect(t.result.current.editorProps).not.toBeNull();
        });

        it.each([
            ['closing the dialog', (t: ReturnType<typeof slow>) => t.result.current.dialog.onOpenChange(false)],
            ['leaving the page', (t: ReturnType<typeof slow>) => t.unmount()],
        ])('%s stops it', async (_name, leave) => {
            const t = slow();

            const { done } = await start(t);

            act(() => leave(t));

            expect(t.signals[0].aborted).toBe(true);
            await expect(done).resolves.toBeUndefined();
        });
    });

    describe('server record and replace confirmation', () => {
        const existing = (mapId: string) => ({
            campaignId: 'c1',
            defaultName: 'Map',
            mapId,
            mapSize: { width: 1500, height: 1000 },
            generate,
        });

        it('paint on a reloaded page hands the stored sceneVersion to the editor', async () => {
            const stored = {
                scene: emptyScene('world', { w: 8, h: 8 }, 'color', 1, 'ocean'),
                sceneVersion: 3,
            };

            vi.mocked(getTerrainScene).mockResolvedValue(stored as never);

            const { loadMaskSet } = await import('@/lib/utils/canvas/terrain/bake/load-masks');

            vi.mocked(loadMaskSet).mockResolvedValueOnce(createMaskSet(8, 8, 1));

            const { result } = renderHook(() => useWorldTerrainFlow(existing('m1')), { wrapper });

            await act(() => result.current.open('paint'));

            expect(result.current.editorProps).not.toBeNull();
            expect(result.current.editorProps?.mount.sceneVersion).toBe(3);
        });

        it('generate over an existing map hands the stored sceneVersion to the editor', async () => {
            vi.mocked(getTerrainScene).mockResolvedValue({ scene: null, sceneVersion: 5 } as never);

            const { result } = renderHook(() => useWorldTerrainFlow(existing('m1')), { wrapper });

            await act(() => result.current.dialog.onAccept({ seed: 1, style: 'color' }));

            expect(result.current.editorProps?.mount.sceneVersion).toBe(5);
        });

        it('paint over an uploaded image (no terrain) asks first and stops on decline', async () => {
            confirmMock.mockResolvedValueOnce(false);

            const { result } = renderHook(() => useWorldTerrainFlow(existing('m1')), { wrapper });

            await act(() => result.current.open('paint'));

            expect(confirmMock).toHaveBeenCalledTimes(1);
            expect(result.current.editorProps).toBeNull();
        });

        it('a brand new map starts from version 0', async () => {
            const { result } = renderHook(
                () => useWorldTerrainFlow({ campaignId: 'c1', defaultName: 'Map', generate }),
                { wrapper }
            );

            await act(() => result.current.open('paint'));

            expect(result.current.editorProps?.mount.sceneVersion).toBe(0);
        });

        it('generate after the first save of a new map asks before replacing it', async () => {
            const { result } = renderHook(
                () => useWorldTerrainFlow({ campaignId: 'c1', defaultName: 'Map', name: 'W', generate }),
                { wrapper }
            );

            await act(() => result.current.open('paint'));
            await act(() => result.current.editorProps?.mount.ensureOwner() as Promise<unknown>);
            await act(() => result.current.dialog.onAccept({ seed: 1, style: 'color' }));

            expect(confirmMock).toHaveBeenCalledTimes(1);
        });

        it('uses the translated default name for a new map without a name', async () => {
            const { result } = renderHook(
                () => useWorldTerrainFlow({ campaignId: 'c1', defaultName: 'Карта', generate }),
                { wrapper }
            );

            await act(() => result.current.open('paint'));
            await act(() => result.current.editorProps?.mount.ensureOwner() as Promise<unknown>);

            expect(createWorldMap).toHaveBeenCalledWith('c1', expect.objectContaining({ name: 'Карта' }));
        });

    describe('world channel scenes', () => {
        it('a new world map opens with the channel scene and 7 masks', async () => {
            const { result } = renderHook(
                () => useWorldTerrainFlow({ campaignId: 'c1', defaultName: 'Map', generate }),
                { wrapper }
            );

            await act(() => result.current.open('paint'));

            const props = result.current.editorProps;

            expect(props?.initialScene.materials).toEqual([...WORLD_CHANNELS]);
            expect(props?.initialMasks.data).toHaveLength(8);
        });

        it('opens an old-format stored scene normalized with fresh world masks', async () => {
            const old = emptyScene('world', { w: 1000, h: 500 }, 'ink', 7, 'ocean');

            old.materials = ['sea-shallow', 'land'];

            vi.mocked(getTerrainScene).mockResolvedValue({ scene: old, sceneVersion: 1 } as never);

            const { loadMaskSet } = await import('@/lib/utils/canvas/terrain/bake/load-masks');

            vi.mocked(loadMaskSet).mockResolvedValueOnce(createMaskSet(8, 8, 1));

            const { result } = renderHook(
                () => useWorldTerrainFlow({ campaignId: 'c1', defaultName: 'Map', mapId: 'm1', generate }),
                { wrapper }
            );

            await act(() => result.current.open('paint'));

            const props = result.current.editorProps;

            expect(props?.initialScene.materials).toEqual([...WORLD_CHANNELS]);
            expect(props?.initialScene.style).toBe('ink');
            expect(props?.initialScene.seed).toBe(7);
            expect(props?.initialMasks.data).toHaveLength(8);
        });

        it('upgrades an 11-channel scene in place and keeps its masks, padded to seven', async () => {
            const old = emptyWorldScene({ w: 1000, h: 500 }, 'color', 3);

            old.materials = old.materials.slice(0, 11);

            vi.mocked(getTerrainScene).mockResolvedValue({ scene: old, sceneVersion: 1 } as never);

            const { loadMaskSet } = await import('@/lib/utils/canvas/terrain/bake/load-masks');

            const loaded = createMaskSet(8, 8, 3);

            loaded.data[0][0] = 99;
            vi.mocked(loadMaskSet).mockResolvedValueOnce(loaded);

            const { result } = renderHook(
                () => useWorldTerrainFlow({ campaignId: 'c1', defaultName: 'Map', mapId: 'm1', generate }),
                { wrapper }
            );

            await act(() => result.current.open('paint'));

            const props = result.current.editorProps;

            expect(props?.initialScene.materials).toEqual([...WORLD_CHANNELS]);
            expect(props?.initialMasks.data).toHaveLength(8);
            expect(props?.initialMasks.data[0][0]).toBe(99);
        });

        it('location mode keeps its own blank scene', async () => {
            const { result } = renderHook(
                () => useWorldTerrainFlow({ campaignId: 'c1', defaultName: 'Map', mode: 'location', generate }),
                { wrapper }
            );

            await act(() => result.current.open('paint'));

            const props = result.current.editorProps;

            expect(props?.initialScene.materials).toEqual([]);
            expect(props?.initialMasks.data).toHaveLength(1);
            expect(props?.initialScene.settlement?.houses).toEqual([]);
            expect(props!.initialScene.size.w / props!.initialScene.size.h).toBeCloseTo(7 / 5, 2);
        });

        it('opens a saved scene of the old building format as an empty settlement of the same size', async () => {
            const old = { ...emptyScene('location', { w: 4096, h: 2926 }, 'color', 3, 'grass'), buildings: [{ id: 'b' }] };

            vi.mocked(getTerrainScene).mockResolvedValue({ scene: old, sceneVersion: 4 } as never);
            vi.mocked(loadMaskSet).mockResolvedValue(createMaskSet(8, 8, 3));

            const { result } = renderHook(
                () => useWorldTerrainFlow({ campaignId: 'c1', defaultName: 'Map', mapId: 'm1', mode: 'location', generate }),
                { wrapper }
            );

            await act(() => result.current.open('paint'));

            const props = result.current.editorProps;

            expect(props?.initialScene.settlement).toBeDefined();
            expect(props?.initialScene.size).toEqual(old.size);
            expect(props?.initialMasks.data).toHaveLength(1);
        });
    });
    });
});
