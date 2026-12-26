// @vitest-environment happy-dom
import type { ComponentProps } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BattleTerrainEditor } from '../BattleTerrainEditor';

import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { ApiError } from '@/lib/api/client';
import {
    fetchMaskBlob,
    getTerrainScene,
    postTerrainBake,
    putTerrainScene,
    uploadTerrainImage,
    uploadTerrainMask,
} from '@/lib/api/terrain';
import { terrainKeys } from '@/lib/hooks/terrain';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import type { BattleMapSaveInput } from '@/lib/schemas/maps/battle-maps';
import { encodeMaskPng } from '@/lib/utils/canvas/terrain/bake/png';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyScene } from '@/lib/utils/terrain/scene';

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
    painted: vi.fn(() => Promise.resolve()),
    settleAsync: vi.fn((onReady: () => void) => onReady()),
    settlementBake: vi.fn(() => ({ topAlpha: null, water: null })),
    groundPoint: <T,>(p: T) => p,
    animated: false,
    dispose: vi.fn(),
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

vi.mock('@/lib/utils/canvas/terrain/renderer', () => ({ createTerrainRenderer: () => stubRenderer }));

vi.mock('@/lib/utils/canvas/terrain/bake/bake', () => ({
    bakeTerrainImage: vi.fn(async () => ({ blob: new Blob(['x']), w: 1, h: 1 })),
    bakeAnimMask: vi.fn(async () => null),
}));

vi.mock('@/lib/api/terrain', () => ({
    getTerrainScene: vi.fn(),
    fetchMaskBlob: vi.fn(),
    putTerrainScene: vi.fn(),
    postTerrainBake: vi.fn(),
    uploadTerrainImage: vi.fn(),
    uploadTerrainMask: vi.fn(),
}));

vi.mock('@/lib/api/battle-maps', () => ({
    getMapArt: vi.fn(async () => ({ scene: null })),
    getBattleMap: vi.fn(async () => mapOf(5)),
}));

vi.mock('@/lib/utils/common/browser/image-decode', () => ({
    loadImage: () => Promise.reject(new Error('no network')),
}));

const SIZE = { w: 32, h: 32 };

const mapOf = (version: number) => ({
    version,
    map: { cols: 2, rows: 2, background: 'https://cdn/photo.webp', opacity: 1 },
    walls: ['0:0:e'],
    bars: [],
});

const saveBaseOf = (version: number) => {
    const { map, walls, bars } = mapOf(version);

    return { name: 'Cave', map, walls, bars, expectedVersion: version } as BattleMapSaveInput;
};

const stored = (seed: number, sceneVersion: number) => ({
    scene: { ...emptyScene('battle', SIZE, 'color', seed, 'grass'), materials: ['lava'], masks: [`stored-${seed}`] },
    sceneVersion,
    bakedSceneVersion: sceneVersion,
});

const cacheKey = terrainKeys.scene({ kind: 'battle', campaignId: 'c', mapId: 'm' });

const deferred = <T,>() => {
    let resolve!: (value: T) => void;

    const promise = new Promise<T>((done) => {
        resolve = done;
    });

    return { promise, resolve };
};

type Props = ComponentProps<typeof BattleTerrainEditor>;

async function mount(initial: Partial<Props> = {}) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    const onClose = vi.fn();

    const ui = (props: Partial<Props> | null) => (
        <QueryClientProvider client={client}>
            <ConfirmProvider>
                {props && (
                    <BattleTerrainEditor
                        campaignId="c"
                        mapId="m"
                        getSaveBase={async () => undefined}
                        onClose={onClose}
                        {...props}
                    />
                )}
            </ConfirmProvider>
        </QueryClientProvider>
    );

    const { NextIntlClientProvider } = await vi.importActual<typeof import('next-intl')>('next-intl');

    const { loadMessages } = await import('@/lib/i18n/scopes/messages');

    const messages = await loadMessages('en', ['common', 'validation', 'terrain', 'terrainEntry']);

    const view = await renderWithIntl(ui(initial), { locale: 'en', namespaces: ['common', 'validation', 'terrain', 'terrainEntry'] });

    const show = (props: Partial<Props> | null) =>
        view.rerender(
            <NextIntlClientProvider locale="en" messages={messages}>
                {ui(props)}
            </NextIntlClientProvider>
        );

    return { client, onClose, show };
}

const canvas = () => document.querySelector('canvas');

const opened = () =>
    waitFor(() => {
        const node = canvas();

        if (!node) throw new Error('editor is not open');

        return node;
    });

const stroke = () => {
    const at = { clientX: 50, clientY: 50, buttons: 1 };

    fireEvent.pointerDown(canvas() as HTMLCanvasElement, at);
    fireEvent.pointerUp(canvas() as HTMLCanvasElement, at);
};

const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save' }));

const retryButton = () => screen.findByRole('button', { name: /again|retry/i });

const flush = () => act(async () => void (await new Promise((done) => setTimeout(done, 20))));

const puts = () => vi.mocked(putTerrainScene).mock.calls;

describe('BattleTerrainEditor session', () => {
    beforeEach(async () => {
        vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({
            left: 0,
            top: 0,
            width: 100,
            height: 100,
        } as DOMRect);

        const mask = await encodeMaskPng(new Uint8ClampedArray(SIZE.w * SIZE.h * 4), SIZE.w, SIZE.h);

        let uploads = 0;

        vi.mocked(getTerrainScene).mockResolvedValue(stored(1, 3) as never);
        vi.mocked(fetchMaskBlob).mockResolvedValue(mask);
        vi.mocked(uploadTerrainMask).mockImplementation(async () => `uploaded-${++uploads}`);
        vi.mocked(uploadTerrainImage).mockResolvedValue('baked-url');
        vi.mocked(putTerrainScene).mockImplementation(
            async (_ref, body) => ({ scene: body.scene, sceneVersion: body.expectedSceneVersion + 1 }) as never
        );
        vi.mocked(postTerrainBake).mockResolvedValue({ stale: true } as never);
    });

    afterEach(() => {
        cleanup();
        vi.restoreAllMocks();
        vi.resetAllMocks();
        stubRenderer.settleAsync.mockImplementation((onReady: () => void) => onReady());
    });

    it('keeps the same editor when the save returns new mask urls', async () => {
        const baked = deferred<never>();

        vi.mocked(postTerrainBake).mockReturnValue(baked.promise);

        const { onClose } = await mount();

        const surface = await opened();

        stroke();
        save();
        await waitFor(() => expect(postTerrainBake).toHaveBeenCalled());
        await flush();

        expect(puts()[0][1].scene.masks).toEqual(['uploaded-1']);
        expect(canvas()).toBe(surface);
        expect(fetchMaskBlob).toHaveBeenCalledTimes(1);
        expect(getTerrainScene).toHaveBeenCalledTimes(1);

        await act(async () => baked.resolve({ stale: true } as never));
        await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));

        expect(onClose).toHaveBeenCalledWith(true);
    });

    it('keeps the error and the retry button after a failed bake', async () => {
        vi.mocked(postTerrainBake).mockRejectedValueOnce(new Error('bake'));

        const { onClose } = await mount();

        const surface = await opened();

        stroke();
        save();

        const retry = await retryButton();

        await flush();

        expect(canvas()).toBe(surface);
        expect(screen.getByRole('alert')).toContainElement(retry);

        fireEvent.click(retry);
        await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));

        expect(putTerrainScene).toHaveBeenCalledTimes(1);
    });

    it('opened after a failed bake it offers the bake again, without a new save', async () => {
        vi.mocked(getTerrainScene).mockResolvedValue({ ...stored(1, 3), bakedSceneVersion: 2 } as never);

        const { onClose } = await mount();

        await opened();

        const retry = await retryButton();

        expect(screen.getByRole('alert')).toHaveTextContent('could not be baked');
        expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();

        await flush();
        fireEvent.click(retry);
        await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));

        expect(putTerrainScene).not.toHaveBeenCalled();
        expect(vi.mocked(postTerrainBake).mock.calls[0][1]).toMatchObject({ sceneVersion: 3, bakedUrl: 'baked-url' });
    });

    it('waits for the textures before it offers the bake: it would be a blank picture', async () => {
        const drawn = deferred<void>();

        stubRenderer.painted.mockReturnValueOnce(drawn.promise);
        vi.mocked(getTerrainScene).mockResolvedValue({ ...stored(1, 3), bakedSceneVersion: 2 } as never);
        await mount();
        await opened();
        await flush();

        expect(screen.queryByRole('alert')).toBeNull();

        await act(async () => drawn.resolve());

        expect(await retryButton()).toBeEnabled();
    });

    it('a refused save says why and keeps the strokes for the next one', async () => {
        const issues = [{ code: 'custom', path: ['save', 'map', 'terrain'], message: 'Too many terrain cells' }];

        vi.mocked(putTerrainScene).mockRejectedValueOnce(
            new ApiError('refused', 400, '/x', { error: 'Invalid request data', issues })
        );

        const { onClose } = await mount();

        await opened();
        stroke();
        save();

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Not saved: Too many terrain cells. Your changes are still here.'
        );

        save();
        await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));

        expect(puts()).toHaveLength(2);
        expect(puts()[1][1].scene.masks).toEqual(['uploaded-2']);
    });

    it.each([
        ['another tab moved the cached version', (client: QueryClient) => client.setQueryData(cacheKey, stored(9, 9))],
        ['the cached record is gone', (client: QueryClient) => client.removeQueries({ queryKey: cacheKey })],
    ])('expects the version of its own session when %s', async (_name, disturb) => {
        vi.mocked(postTerrainBake).mockRejectedValueOnce(new Error('bake'));

        const { client, onClose } = await mount();

        await opened();
        act(() => void disturb(client));
        stroke();
        save();
        await retryButton();

        act(() => void disturb(client));
        fireEvent.keyDown(window, { key: 's' });
        stroke();
        save();
        await waitFor(() => expect(onClose).toHaveBeenCalled());

        expect(puts().map((call) => call[1].expectedSceneVersion)).toEqual([3, 4]);
    });

    it('loads the fresh scene when it is opened again, not the cached one', async () => {
        const { client, show } = await mount();

        await opened();
        show(null);

        expect(canvas()).toBeNull();

        client.setQueryData(cacheKey, stored(1, 3));
        vi.mocked(getTerrainScene).mockResolvedValue(stored(2, 7) as never);
        show({});
        await opened();
        stroke();
        save();
        await waitFor(() => expect(putTerrainScene).toHaveBeenCalled());

        expect(fetchMaskBlob).toHaveBeenLastCalledWith('stored-2');
        expect(puts()[0][1]).toMatchObject({ expectedSceneVersion: 7, scene: { seed: 2 } });
    });

    it('saves a generated scene over stored terrain with the stored version', async () => {
        const generated = {
            scene: emptyScene('battle', SIZE, 'color', 5, 'grass'),
            masks: createMaskSet(SIZE.w, SIZE.h, 1),
        };

        const baked = deferred<never>();

        vi.mocked(postTerrainBake).mockReturnValue(baked.promise);

        const { onClose } = await mount({ generated });

        const surface = await opened();

        save();
        await waitFor(() => expect(postTerrainBake).toHaveBeenCalled());
        await flush();

        expect(puts()[0][1]).toMatchObject({ expectedSceneVersion: 3, scene: { seed: 5, masks: ['uploaded-1'] } });
        expect(fetchMaskBlob).not.toHaveBeenCalled();
        expect(canvas()).toBe(surface);

        await act(async () => baked.resolve({ stale: true } as never));
        await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
    });

    it('asks before the tab closes with a generated scene, and with edits on a stored one', async () => {
        const closesTabQuietly = () => window.dispatchEvent(new Event('beforeunload', { cancelable: true }));

        const { show } = await mount();

        await opened();

        expect(closesTabQuietly()).toBe(true);

        stroke();

        expect(closesTabQuietly()).toBe(false);

        show(null);

        expect(closesTabQuietly()).toBe(true);

        show({
            generated: {
                scene: emptyScene('battle', SIZE, 'color', 5, 'grass'),
                masks: createMaskSet(SIZE.w, SIZE.h, 1),
            },
        });
        await opened();

        expect(closesTabQuietly()).toBe(false);
    });

    it('overwrites a newer version with a fresh map base and uploads the masks it dropped', async () => {
        const getSaveBase = vi.fn(async () => undefined);

        vi.mocked(putTerrainScene).mockRejectedValueOnce(new ApiError('conflict', 409, '/x'));

        const { onClose } = await mount({ getSaveBase });

        await opened();

        vi.mocked(getTerrainScene).mockResolvedValue(stored(2, 9) as never);
        fireEvent.keyDown(window, { key: 's' });
        stroke();
        save();

        fireEvent.click(await screen.findByRole('button', { name: 'Save my version' }));
        fireEvent.click(
            within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Save my version' })
        );
        await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));

        expect(puts().map(([, body]) => [body.expectedSceneVersion, body.scene.masks])).toEqual([
            [3, ['stored-1']],
            [9, ['uploaded-1']],
        ]);
        expect(getSaveBase).toHaveBeenCalledTimes(2);
    });

    it('a map changed elsewhere before its first terrain is a conflict, and saving over it takes the fresh version', async () => {
        vi.mocked(getTerrainScene).mockResolvedValue({ scene: null, sceneVersion: 0 } as never);
        vi.mocked(putTerrainScene).mockRejectedValueOnce(new ApiError('conflict', 409, '/x'));

        const { onClose } = await mount({ getSaveBase: async () => saveBaseOf(8) });

        await opened();
        stroke();
        save();

        fireEvent.click(await screen.findByRole('button', { name: 'Save my version' }));
        fireEvent.click(
            within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Save my version' })
        );
        await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));

        expect(puts().map(([, body]) => [body.expectedSceneVersion, body.save?.expectedVersion, body.save?.walls])).toEqual([
            [0, 5, ['0:0:e']],
            [0, 8, ['0:0:e']],
        ]);
    });

    it('has nothing to save on a plain map until something is painted', async () => {
        vi.mocked(getTerrainScene).mockResolvedValue({ scene: null, sceneVersion: 0 } as never);

        await mount();
        await opened();

        expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
        stroke();
        expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    });

    it('starts a new session for another map and ignores the unfinished save of the first one', async () => {
        const response = deferred<never>();

        vi.mocked(getTerrainScene).mockImplementation(
            async ({ mapId }) => (mapId === 'm' ? stored(1, 3) : stored(2, 8)) as never
        );
        vi.mocked(putTerrainScene).mockReturnValueOnce(response.promise);

        const { onClose, show } = await mount();

        const first = await opened();

        stroke();
        save();
        await waitFor(() => expect(putTerrainScene).toHaveBeenCalled());

        show({ mapId: 'other' });

        await waitFor(() => expect(canvas()).not.toBe(first));

        const second = await opened();

        await act(async () => response.resolve({ scene: stored(1, 4).scene, sceneVersion: 4 } as never));
        await flush();

        expect(postTerrainBake).not.toHaveBeenCalled();
        expect(onClose).not.toHaveBeenCalled();
        expect(canvas()).toBe(second);

        stroke();
        save();
        await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));

        expect(puts()[1][0]).toMatchObject({ mapId: 'other' });
        expect(puts()[1][1]).toMatchObject({ expectedSceneVersion: 8, scene: { seed: 2 } });
    });

    it('shows an error instead of an empty scene when the stored one cannot be loaded', async () => {
        vi.mocked(getTerrainScene).mockRejectedValue(new Error('offline'));

        const { onClose } = await mount();

        expect(await screen.findByRole('alert')).toBeTruthy();
        expect(canvas()).toBeNull();

        vi.mocked(getTerrainScene).mockResolvedValue(stored(1, 3) as never);
        fireEvent.click(await retryButton());
        await opened();

        expect(onClose).not.toHaveBeenCalled();
    });

    it('can be closed while the scene cannot be loaded', async () => {
        vi.mocked(getTerrainScene).mockRejectedValue(new Error('offline'));

        const { onClose } = await mount();

        await screen.findByRole('alert');
        fireEvent.click(screen.getByRole('button', { name: 'Close' }));

        expect(onClose).toHaveBeenCalledWith(false);
    });
});
