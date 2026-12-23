// @vitest-environment happy-dom
import type { ComponentProps } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TerrainEditor } from '../TerrainEditor';

import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { postTerrainBake, putTerrainScene, uploadTerrainImage, uploadTerrainMask } from '@/lib/api/terrain';
import type { TerrainEditorApi } from '@/lib/hooks/terrain';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import { emptyScene } from '@/lib/utils/terrain/scene';
import type { TerrainOwnerRef } from '@/types/terrain';

enableRealIntl();

const stubRenderer = vi.hoisted(() => ({
    setScene: vi.fn(),
    setSettlementLabels: vi.fn(),
    uploadMasks: vi.fn(),
    hasMasks: vi.fn(() => false),
    setStamps: vi.fn(),
    draw: vi.fn(),
    settle: vi.fn(),
    settleAsync: vi.fn(async (onReady: () => void) => onReady()),
    settlementTopAlpha: vi.fn(() => null),
    animated: false,
    dispose: vi.fn(),
}));

vi.mock('@/lib/utils/canvas/terrain/renderer', () => ({ createTerrainRenderer: () => stubRenderer }));

vi.mock('@/lib/utils/canvas/terrain/bake', () => ({
    bakeTerrainImage: vi.fn(async () => ({ blob: new Blob(['x']), w: 1, h: 1 })),
    bakeAnimMask: vi.fn(async () => null),
}));

vi.mock('@/lib/api/terrain', () => ({
    putTerrainScene: vi.fn(),
    postTerrainBake: vi.fn(),
    uploadTerrainImage: vi.fn(),
    uploadTerrainMask: vi.fn(),
}));

vi.mock('@/lib/utils/common/image-decode', () => ({
    loadImage: () => Promise.reject(new Error('no network')),
}));

const owner: TerrainOwnerRef = { kind: 'world', campaignId: 'c', mapId: 'm' };

const scene = emptyScene('world', { w: 100, h: 100 }, 'color', 1, 'grass');

const deferred = <T,>() => {
    let resolve!: (value: T) => void;

    let reject!: (error: Error) => void;

    const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
    });

    return { promise, resolve, reject };
};

const putEchoes = () =>
    vi.mocked(putTerrainScene).mockImplementation(
        async (_ref, body) => ({ scene: body.scene, sceneVersion: 2 }) as never
    );

const render = (props: Partial<ComponentProps<typeof TerrainEditor>> = {}) =>
    renderWithIntl(
        <QueryClientProvider client={new QueryClient()}>
            <ConfirmProvider>
                <TerrainEditor owner={owner} mode="world" initialScene={scene} onClose={vi.fn()} {...props} />
            </ConfirmProvider>
        </QueryClientProvider>,
        { locale: 'en', namespaces: ['common', 'validation', 'terrain'] }
    );

const canvas = () => document.querySelector('canvas') as HTMLCanvasElement;

const at = (x: number, y = x) => ({ clientX: x, clientY: y, buttons: 1 });

const stroke = (x = 50) => {
    fireEvent.pointerDown(canvas(), at(x));
    fireEvent.pointerUp(canvas(), at(x));
};

const button = (name: string | RegExp) => screen.getByRole('button', { name });

const clickSave = () => fireEvent.click(button('Save'));

const flush = () => act(async () => void (await new Promise((done) => setTimeout(done, 20))));

const spyTool = () => ({
    id: 'wall',
    icon: () => null,
    hotkey: 'W',
    labelKey: 'tools.material.name',
    group: 'lines' as const,
    onPointer: vi.fn(),
    onHover: vi.fn(),
});

describe('TerrainEditor while saving', () => {
    beforeEach(() => {
        vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({
            left: 0,
            top: 0,
            width: 100,
            height: 100,
        } as DOMRect);

        putEchoes();
        vi.mocked(uploadTerrainMask).mockResolvedValue('mask-url');
        vi.mocked(uploadTerrainImage).mockResolvedValue('baked-url');
        vi.mocked(postTerrainBake).mockResolvedValue({ stale: true } as never);
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.mocked(putTerrainScene).mockReset();
        vi.mocked(postTerrainBake).mockReset();
    });

    it('saves, bakes and closes when nothing changed meanwhile', async () => {
        const onClose = vi.fn();

        await render({ onClose });

        stroke();
        clickSave();

        await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    });

    it('is locked from the click, before the owner exists, and saves once', async () => {
        const created = deferred<TerrainOwnerRef>();

        const ensureOwner = vi.fn(() => created.promise);

        await render({ owner: undefined, mount: { ensureOwner, stylePanel: <div>style-body</div> } });

        fireEvent.keyDown(window, { key: 'y' });
        stroke();
        await flush();

        const save = button('Save');

        act(() => {
            save.click();
            save.click();
        });

        expect(save).toBeDisabled();
        expect(button('Cancel')).toBeDisabled();
        expect(button('Undo').closest('[inert]')).not.toBeNull();
        expect(screen.getByText('style-body').closest('[inert]')).not.toBeNull();

        const uploads = stubRenderer.uploadMasks.mock.calls.length;

        stroke(20);
        fireEvent.keyDown(window, { key: 'z', metaKey: true });
        await flush();

        expect(stubRenderer.uploadMasks.mock.calls.length).toBe(uploads);

        await act(async () => created.resolve(owner));
        await waitFor(() => expect(postTerrainBake).toHaveBeenCalled());

        expect(ensureOwner).toHaveBeenCalledTimes(1);
        expect(putTerrainScene).toHaveBeenCalledTimes(1);
    });

    it('stays locked during battleSave and through the bake', async () => {
        const base = deferred<undefined>();

        const baked = deferred<never>();

        vi.mocked(postTerrainBake).mockReturnValue(baked.promise);

        await render({ mount: { battleSave: () => base.promise } });

        stroke();
        clickSave();
        await flush();

        expect(button('Cancel')).toBeDisabled();
        expect(putTerrainScene).not.toHaveBeenCalled();

        await act(async () => base.resolve(undefined));
        await waitFor(() => expect(postTerrainBake).toHaveBeenCalled());

        expect(button('Cancel')).toBeDisabled();

        await act(async () => baked.reject(new Error('bake')));
        await waitFor(() => expect(button('Cancel')).toBeEnabled());
    });

    it('sends no pointer, hover or key input to the mount', async () => {
        const base = deferred<undefined>();

        const tool = spyTool();

        const onKey = vi.fn(() => false);

        await render({
            mount: { battleSave: () => base.promise, startDirty: true, extraTools: [tool], initialTool: 'wall', onKey },
        });

        clickSave();
        tool.onHover.mockClear();

        stroke();
        fireEvent.pointerMove(canvas(), { clientX: 30, clientY: 30, buttons: 0 });
        fireEvent.keyDown(window, { key: 'b' });

        expect(tool.onPointer).not.toHaveBeenCalled();
        expect(tool.onHover).not.toHaveBeenCalled();
        expect(onKey).not.toHaveBeenCalled();
        expect(screen.getAllByRole('button', { name: /^Material/ })[0]).not.toHaveAttribute('aria-pressed', 'true');
    });

    it('finishes an active stroke at its last point and accepts a new one after a failure', async () => {
        const tool = spyTool();

        vi.mocked(putTerrainScene).mockRejectedValue(new Error('offline'));

        await render({ mount: { startDirty: true, extraTools: [tool], initialTool: 'wall' } });

        fireEvent.pointerDown(canvas(), at(10));
        fireEvent.pointerMove(canvas(), at(40));

        const last = tool.onPointer.mock.calls.at(-1)?.[1];

        clickSave();

        expect(tool.onPointer.mock.calls.map(([phase]) => phase)).toEqual(['down', 'move', 'up']);
        expect(tool.onPointer.mock.calls[2][1]).toEqual(last);

        await waitFor(() => expect(button('Save')).toBeEnabled());

        fireEvent.pointerMove(canvas(), at(60));
        fireEvent.pointerUp(canvas(), at(60));

        expect(tool.onPointer).toHaveBeenCalledTimes(3);

        stroke();

        expect(tool.onPointer).toHaveBeenCalledTimes(5);
    });

    it('includes the stroke finished by the save itself', async () => {
        await render({ mount: { startDirty: true } });

        fireEvent.keyDown(window, { key: 's' });
        fireEvent.pointerDown(canvas(), at(50));
        clickSave();

        await waitFor(() => expect(putTerrainScene).toHaveBeenCalled());

        expect(vi.mocked(putTerrainScene).mock.calls[0][1].scene.stamps.length).toBeGreaterThan(0);
    });

    it('does not close when the scene changed after the save started', async () => {
        const onClose = vi.fn();

        const response = deferred<never>();

        vi.mocked(putTerrainScene).mockReturnValueOnce(response.promise);

        let api: TerrainEditorApi | undefined;

        const overlay = (current: TerrainEditorApi) => {
            api = current;

            return null;
        };

        await render({ onClose, mount: { overlay } });

        stroke();
        clickSave();
        await waitFor(() => expect(putTerrainScene).toHaveBeenCalled());

        act(() => api?.updateScene({ seed: 99 }));
        await act(async () => response.resolve({ scene, sceneVersion: 2 } as never));
        await waitFor(() => expect(button('Save')).toBeEnabled());

        expect(postTerrainBake).toHaveBeenCalledTimes(1);
        expect(onClose).not.toHaveBeenCalled();

        clickSave();
        await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));

        expect(vi.mocked(putTerrainScene).mock.calls[1][1].scene.seed).toBe(99);
    });

    describe('bake retry', () => {
        const failBake = async (onClose: () => void) => {
            vi.mocked(postTerrainBake).mockRejectedValueOnce(new Error('bake'));

            await render({ onClose });

            stroke();
            clickSave();

            return screen.findByRole('button', { name: /again|retry/i });
        };

        it('locks the editor, does not save again and closes', async () => {
            const onClose = vi.fn();

            const retry = await failBake(onClose);

            const baked = deferred<never>();

            vi.mocked(postTerrainBake).mockReturnValueOnce(baked.promise);
            fireEvent.click(retry);

            expect(button('Cancel')).toBeDisabled();

            await flush();
            await act(async () => baked.resolve({ stale: true } as never));
            await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));

            expect(putTerrainScene).toHaveBeenCalledTimes(1);
        });

        it('saves edits made after the failed bake before closing', async () => {
            const onClose = vi.fn();

            const retry = await failBake(onClose);

            fireEvent.keyDown(window, { key: 's' });
            stroke();
            fireEvent.click(retry);

            await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));

            expect(putTerrainScene).toHaveBeenCalledTimes(2);
            expect(vi.mocked(putTerrainScene).mock.calls[1][1].scene.stamps.length).toBeGreaterThan(0);
        });
    });
});
