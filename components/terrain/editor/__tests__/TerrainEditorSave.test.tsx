// @vitest-environment happy-dom
import type { ComponentProps } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TerrainEditor } from '../TerrainEditor';

import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { ApiError } from '@/lib/api/client';
import {
    getTerrainScene,
    postTerrainBake,
    putTerrainScene,
    uploadTerrainImage,
    uploadTerrainMask,
} from '@/lib/api/terrain';
import type { TerrainEditorApi } from '@/lib/hooks/terrain';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import { bakeTerrainImage } from '@/lib/utils/canvas/terrain/bake/bake';
import { emptyScene } from '@/lib/utils/terrain/scene';
import type { TerrainOwnerRef } from '@/types/maps/terrain';

enableRealIntl();

const stubRenderer = vi.hoisted(() => ({
    warm: () => Promise.resolve(),
    setScene: vi.fn(),
    setSettlementLabels: vi.fn(),
    uploadMasks: vi.fn(),
    hasMasks: vi.fn(() => false),
    setStamps: vi.fn(),
    draw: vi.fn(),
    settle: vi.fn(),
    painted: () => Promise.resolve(),
    settleAsync: vi.fn(async (onReady: () => void) => onReady()),
    settlementBake: vi.fn(() => ({ topAlpha: null, water: null })),
    animated: false,
    dispose: vi.fn(),
}));

const push = vi.hoisted(() => vi.fn());

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

vi.mock('@/lib/utils/canvas/terrain/renderer', () => ({ createTerrainRenderer: () => stubRenderer }));

vi.mock('@/lib/utils/canvas/terrain/bake/bake', () => ({
    bakeTerrainImage: vi.fn(async () => ({ blob: new Blob(['x']), w: 1, h: 1 })),
    bakeAnimMask: vi.fn(async () => null),
}));

vi.mock('@/lib/api/terrain', () => ({
    getTerrainScene: vi.fn(),
    putTerrainScene: vi.fn(),
    postTerrainBake: vi.fn(),
    uploadTerrainImage: vi.fn(),
    uploadTerrainMask: vi.fn(),
}));

vi.mock('@/lib/utils/common/browser/image-decode', () => ({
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
        vi.mocked(getTerrainScene).mockReset();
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

    const closesTabQuietly = () => window.dispatchEvent(new Event('beforeunload', { cancelable: true }));

    const captureApi = () => {
        const held: { api?: TerrainEditorApi } = {};

        const overlay = (current: TerrainEditorApi) => {
            held.api = current;

            return null;
        };

        return { held, overlay };
    };

    describe('conflict', () => {
        const openConflict = async (props: Parameters<typeof render>[0] = {}) => {
            vi.mocked(putTerrainScene).mockRejectedValueOnce(new ApiError('conflict', 409, '/x'));
            vi.mocked(getTerrainScene).mockResolvedValue({ scene, sceneVersion: 7 } as never);

            await render({ mount: { sceneVersion: 3 }, ...props });

            fireEvent.keyDown(window, { key: 's' });
            stroke();
            clickSave();

            return screen.findByRole('button', { name: 'Save my version' });
        };

        const versions = () => vi.mocked(putTerrainScene).mock.calls.map(([, body]) => body.expectedSceneVersion);

        it('overwrites the other version only after a confirmation', async () => {
            const onClose = vi.fn();

            fireEvent.click(await openConflict({ onClose }));

            const dialog = await screen.findByRole('alertdialog');

            expect(dialog).toHaveTextContent('cannot be restored');
            expect(versions()).toEqual([3]);

            fireEvent.click(within(dialog).getByRole('button', { name: 'Save my version' }));
            await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));

            const [first, second] = vi.mocked(putTerrainScene).mock.calls.map(([, body]) => body.scene.stamps);

            expect(versions()).toEqual([3, 7]);
            expect(second).toEqual(first);
            expect(second.length).toBeGreaterThan(0);
        });

        it('keeps the edits when the overwrite is cancelled', async () => {
            fireEvent.click(await openConflict());

            const dialog = await screen.findByRole('alertdialog');

            fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
            await flush();

            expect(versions()).toEqual([3]);
            expect(getTerrainScene).not.toHaveBeenCalled();
            expect(button('Save')).toBeEnabled();
            expect(closesTabQuietly()).toBe(false);
        });
    });

    describe('unsaved changes', () => {
        it.each([
            ['a stored world map', { mode: 'world' }],
            ['a nested location', { mode: 'location' }],
        ] as const)('asks before the tab closes with edits on %s', async (_name, props) => {
            await render(props);

            expect(closesTabQuietly()).toBe(true);

            fireEvent.keyDown(window, { key: 's' });
            stroke();

            expect(closesTabQuietly()).toBe(false);
        });

        it('asks before the tab closes with a generated scene nobody touched', async () => {
            await render({ mount: { startDirty: true } });

            expect(closesTabQuietly()).toBe(false);
        });

        it('asks before an in-app link and leaves on confirm', async () => {
            const link = { href: '/elsewhere' };

            await render({ mount: { startDirty: true, toolbarExtras: <a {...link}>elsewhere</a> } });

            fireEvent.click(screen.getByText('elsewhere'));

            const dialog = await screen.findByRole('alertdialog');

            expect(push).not.toHaveBeenCalled();

            fireEvent.click(within(dialog).getByRole('button', { name: 'Leave' }));
            await waitFor(() => expect(push).toHaveBeenCalledWith('/elsewhere'));
        });

        it('is clean after the scene is saved, even when the bake fails', async () => {
            const onClose = vi.fn();

            vi.mocked(postTerrainBake).mockRejectedValueOnce(new Error('bake'));

            await render({ onClose, mount: { startDirty: true } });

            stroke();
            clickSave();
            await screen.findByRole('button', { name: /retry/i });

            expect(button('Save')).toBeDisabled();
            expect(closesTabQuietly()).toBe(true);

            fireEvent.click(button('Cancel'));
            await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));

            expect(screen.queryByRole('alertdialog')).toBeNull();
        });

        it('keeps asking about changes made while the save was running', async () => {
            const onClose = vi.fn();

            const { held, overlay } = captureApi();

            const response = deferred<never>();

            vi.mocked(putTerrainScene).mockReturnValueOnce(response.promise);

            await render({ onClose, mount: { overlay } });

            stroke();
            clickSave();
            await waitFor(() => expect(putTerrainScene).toHaveBeenCalled());

            expect(closesTabQuietly()).toBe(false);

            act(() => held.api?.updateScene({ seed: 99 }));
            await act(async () => response.resolve({ scene, sceneVersion: 2 } as never));
            await waitFor(() => expect(button('Save')).toBeEnabled());

            expect(closesTabQuietly()).toBe(false);
            expect(onClose).not.toHaveBeenCalled();
        });

        it('stays dirty after a failed save', async () => {
            vi.mocked(putTerrainScene).mockRejectedValue(new Error('offline'));

            await render();

            stroke();
            clickSave();
            await screen.findByRole('alert');

            expect(button('Save')).toBeEnabled();
            expect(closesTabQuietly()).toBe(false);
        });
    });

    describe('lost WebGL context', () => {
        const fire = (type: string) =>
            act(async () => {
                canvas().dispatchEvent(new Event(type, { cancelable: true }));
                await new Promise((done) => setTimeout(done, 20));
            });

        it('says so instead of a black canvas, takes no strokes and keeps the edits', async () => {
            const onClose = vi.fn();

            const tool = spyTool();

            await render({ onClose, mount: { extraTools: [tool], initialTool: 'wall', startDirty: true } });

            await fire('webglcontextlost');

            expect(screen.getByText('Restoring the canvas…')).toBeVisible();

            stroke();

            expect(tool.onPointer).not.toHaveBeenCalled();
            expect(button('Save')).toBeEnabled();

            await fire('webglcontextrestored');

            expect(screen.queryByText('Restoring the canvas…')).toBeNull();

            stroke();

            expect(tool.onPointer).toHaveBeenCalledTimes(2);
        });

        it('saves the scene while lost and bakes it once the context is back', async () => {
            const onClose = vi.fn();

            vi.mocked(bakeTerrainImage).mockClear();

            await render({ onClose, mount: { startDirty: true } });
            await fire('webglcontextlost');

            clickSave();

            const retry = await screen.findByRole('button', { name: /retry/i });

            expect(putTerrainScene).toHaveBeenCalledTimes(1);
            expect(bakeTerrainImage).not.toHaveBeenCalled();
            expect(onClose).not.toHaveBeenCalled();

            await fire('webglcontextrestored');
            fireEvent.click(retry);
            await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));

            expect(bakeTerrainImage).toHaveBeenCalledTimes(1);
            expect(putTerrainScene).toHaveBeenCalledTimes(1);
        });
    });
});
