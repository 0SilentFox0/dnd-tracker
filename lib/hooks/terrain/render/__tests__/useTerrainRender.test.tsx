// @vitest-environment happy-dom
import { useEffect } from 'react';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useTerrainRender } from '../useTerrainRender';

import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';

const stub = vi.hoisted(() => ({
    warm: () => Promise.resolve(),
    setScene: vi.fn(),
    setSettlementLabels: vi.fn(),
    uploadMasks: vi.fn(),
    hasMasks: vi.fn(() => false),
    setStamps: vi.fn(),
    draw: vi.fn(),
    settle: vi.fn(),
    painted: vi.fn(() => Promise.resolve()),
    settleAsync: vi.fn((onReady: () => void) => onReady()),
    animated: false,
    dispose: vi.fn(),
}));

const create = vi.hoisted(() => vi.fn());

vi.mock('@/lib/utils/canvas/terrain/renderer', () => ({ createTerrainRenderer: create }));

const loadImage = vi.hoisted(() => vi.fn());

vi.mock('@/lib/utils/common/browser/image-decode', () => ({ loadImage }));

const scene = emptyWorldScene({ w: 100, h: 100 }, 'color', 1);

beforeEach(() => {
    loadImage.mockReset().mockRejectedValue(new Error('no network'));
});

describe('useTerrainRender redraw', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        create.mockReturnValue(stub);
        vi.stubGlobal('requestAnimationFrame', () => 1);
    });

    const setup = () => {
        const masks = createMaskSet(4, 4, 1);

        const canvas = document.createElement('canvas');

        return renderHook(() => useTerrainRender({ current: canvas }, masks));
    };

    it('syncScene uploads the masks once and then only settles for scene-only edits', async () => {
        const { result } = setup();

        await act(async () => {
            result.current.syncScene(scene);
            await new Promise((r) => setTimeout(r, 20));
        });

        expect(stub.uploadMasks).toHaveBeenCalledTimes(1);

        stub.hasMasks.mockReturnValue(true);

        await act(async () => {
            result.current.syncScene({ ...scene, labels: [] });
            await new Promise((r) => setTimeout(r, 20));
        });

        expect(stub.uploadMasks).toHaveBeenCalledTimes(1);
        expect(stub.settleAsync).toHaveBeenCalledTimes(2);
    });

    it('is loading until the first picture is complete', async () => {
        let complete = () => {};

        stub.painted.mockReturnValueOnce(new Promise((resolve) => (complete = resolve)));

        const { result } = setup();

        await act(async () => {
            result.current.syncScene(scene);
            await new Promise((r) => setTimeout(r, 20));
        });

        expect(result.current.loading).toBe(true);

        await act(async () => complete());

        expect(result.current.loading).toBe(false);
    });

    it('redraw always uploads (mask edits, undo)', () => {
        const { result } = setup();

        stub.hasMasks.mockReturnValue(true);
        act(() => result.current.redraw(scene, { x0: 0, y0: 0, x1: 2, y1: 2 }, false));
        act(() => result.current.redraw(scene, undefined, false));
        expect(stub.uploadMasks).toHaveBeenCalledTimes(2);
    });
});

describe('stamps of an unfinished stroke', () => {
    const symbol = (x: number) => ({ t: 'castle', v: 0, x, y: 5, s: 1, r: 0 });

    const wait = () => new Promise((done) => setTimeout(done, 20));

    beforeEach(() => {
        vi.clearAllMocks();
        create.mockReturnValue(stub);
        vi.stubGlobal('requestAnimationFrame', () => 1);
    });

    it('go to the picture once per pointer event, without the rest of the scene', async () => {
        loadImage.mockResolvedValue({ width: 4, height: 4 });

        const { result } = renderHook(() => useTerrainRender({ current: document.createElement('canvas') }, createMaskSet(4, 4, 1)));

        await act(async () => {
            result.current.syncScene({ ...scene, stamps: [symbol(1)] });
            await wait();
        });

        stub.setScene.mockClear();
        stub.setStamps.mockClear();
        loadImage.mockClear();

        const [one, two] = [[symbol(1), symbol(2)], [symbol(1), symbol(2), symbol(3)]];

        await act(async () => {
            result.current.showStamps({ ...scene, stamps: one });
            result.current.showStamps({ ...scene, stamps: two });
            await wait();
        });

        expect(stub.setStamps.mock.calls.map(([stamps]) => stamps)).toEqual([two]);
        expect(stub.setScene).not.toHaveBeenCalled();
        expect(loadImage).not.toHaveBeenCalled();
    });

    it('are not taken back by a scene that was still loading', async () => {
        const { result } = renderHook(() => useTerrainRender({ current: document.createElement('canvas') }, createMaskSet(4, 4, 1)));

        let arrive = (_: unknown) => {};

        loadImage.mockReturnValue(new Promise((done) => (arrive = done)));

        const stamps = [symbol(1), symbol(2)];

        await act(async () => {
            result.current.syncScene({ ...scene, stamps: [symbol(1)] });
            await wait();
            result.current.showStamps({ ...scene, stamps });
            arrive({ width: 4, height: 4 });
            await wait();
        });

        expect(stub.setStamps.mock.lastCall?.[0]).toBe(stamps);
    });
});

describe('useTerrainRender after a lost WebGL context', () => {
    const fresh = () => ({ ...stub, lost: false, dispose: vi.fn(), draw: vi.fn(), uploadMasks: vi.fn(), setScene: vi.fn(), hasMasks: () => false });

    beforeEach(() => {
        vi.clearAllMocks();
        create.mockReset();
        vi.stubGlobal('requestAnimationFrame', (fn: () => void) => {
            fn();

            return 0;
        });
    });

    const wait = () => new Promise((done) => setTimeout(done, 20));

    const setup = async () => {
        const masks = createMaskSet(4, 4, 1);

        const ref = { current: document.createElement('canvas') };

        const hook = renderHook(() => {
            const render = useTerrainRender(ref, masks);

            const { syncScene } = render;

            useEffect(() => syncScene(scene), [syncScene]);

            return render;
        });

        await act(wait);

        const fire = (type: 'webglcontextlost' | 'webglcontextrestored') =>
            act(async () => {
                ref.current.dispatchEvent(new Event(type, { cancelable: true }));
                await wait();
            });

        return { ...hook, masks, fire };
    };

    it('rebuilds the renderer, loads the textures again and uploads the masks from memory', async () => {
        const [first, second] = [fresh(), fresh()];

        create.mockReturnValueOnce(first).mockReturnValueOnce(second);

        const { result, masks, fire } = await setup();

        expect(result.current.renderer).toBe(first);

        await fire('webglcontextlost');

        expect(result.current.contextLost).toBe(true);
        expect(result.current.renderer).toBeNull();
        expect(first.dispose).toHaveBeenCalledTimes(1);
        expect(create).toHaveBeenCalledTimes(1);

        masks.data[0][0] = 77;
        act(() => result.current.redraw(scene, { x0: 0, y0: 0, x1: 1, y1: 1 }, false, false, [0]));

        await fire('webglcontextrestored');

        expect(result.current.contextLost).toBe(false);
        expect(result.current.renderer).toBe(second);
        expect(second.setScene).toHaveBeenCalledWith(scene, expect.any(Map));
        expect(second.uploadMasks.mock.calls).toEqual([[masks]]);
        expect(second.draw).toHaveBeenCalled();
    });

    it('never falls back to "no WebGL" once the editor was open: the edits are still in memory', async () => {
        const first = fresh();

        create.mockReturnValueOnce(first).mockReturnValue(null);

        const { result, fire } = await setup();

        first.lost = true;
        first.setScene.mockImplementation(() => {
            throw new Error('lost');
        });
        act(() => result.current.redraw(scene));

        expect(result.current.noWebgl).toBe(false);

        await fire('webglcontextlost');
        await fire('webglcontextrestored');

        expect(result.current).toMatchObject({ noWebgl: false, contextLost: true, renderer: null });
    });

    it('keeps waiting when the rebuilt renderer cannot take the scene', async () => {
        const broken = fresh();

        broken.setScene.mockImplementation(() => {
            throw new Error('pass unavailable');
        });
        create.mockReturnValueOnce(fresh()).mockReturnValue(broken);

        const { result, fire } = await setup();

        await fire('webglcontextlost');
        await fire('webglcontextrestored');

        expect(result.current).toMatchObject({ noWebgl: false, contextLost: true, renderer: null });
    });

    it('draws nothing between the loss and its event', async () => {
        const first = fresh();

        create.mockReturnValue(first);

        const { result } = await setup();

        first.draw.mockClear();
        first.lost = true;
        act(() => result.current.drawView({ x: 0, y: 0, zoom: 2 }));

        expect(first.draw).not.toHaveBeenCalled();
    });
});

describe('useTerrainRender worker', () => {
    it('is closed together with the renderer', () => {
        create.mockClear().mockReturnValue(stub);

        const { unmount } = renderHook(() => useTerrainRender({ current: document.createElement('canvas') }, createMaskSet(4, 4, 1)));

        const dispose = vi.spyOn(create.mock.lastCall?.[1], 'dispose');

        unmount();

        expect(stub.dispose).toHaveBeenCalled();
        expect(dispose).toHaveBeenCalled();
    });
});
