// @vitest-environment happy-dom
import { type ComponentProps, StrictMode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TerrainEditor } from '../TerrainEditor';

import { putTerrainScene } from '@/lib/api/terrain';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import { emptyScene } from '@/lib/utils/terrain/scene';
import type { TerrainOwnerRef } from '@/types/terrain';

enableRealIntl();

const stubRenderer = vi.hoisted(() => ({
    setScene: vi.fn(),
    uploadMasks: vi.fn(),
    setStamps: vi.fn(),
    setBuildings: vi.fn(),
    draw: vi.fn(),
    dispose: vi.fn(),
}));

const renderer = vi.hoisted(() => ({ available: false, created: 0 }));

vi.mock('@/lib/utils/canvas/terrain/renderer', () => ({
    createTerrainRenderer: () => {
        renderer.created += 1;

        return renderer.available ? stubRenderer : null;
    },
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

const render = (
    locale: 'uk' | 'en' = 'uk',
    props: Partial<ComponentProps<typeof TerrainEditor>> = {},
    strict = false
) => {
    const tree = (
        <QueryClientProvider client={new QueryClient()}>
            <TerrainEditor owner={owner} mode="world" initialScene={scene} onClose={vi.fn()} {...props} />
        </QueryClientProvider>
    );

    return renderWithIntl(strict ? <StrictMode>{tree}</StrictMode> : tree, {
        locale,
        namespaces: ['common', 'validation', 'terrain'],
    });
};

afterEach(() => {
    cleanup();
    renderer.available = false;
    renderer.created = 0;
    vi.clearAllMocks();
});

describe('TerrainEditor', () => {
    it('shows the NoWebgl message in Ukrainian when WebGL2 is unavailable', async () => {
        await render();

        expect(await screen.findByText('Редактор недоступний')).toBeInTheDocument();
    });

    it('renders the toolbar from keys and undoes with Cmd+Z', async () => {
        renderer.available = true;

        await render('en');

        const canvas = document.querySelector('canvas') as HTMLCanvasElement;

        vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
            left: 0,
            top: 0,
            width: 100,
            height: 100,
        } as DOMRect);

        expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();

        fireEvent.pointerDown(canvas, { clientX: 50, clientY: 50, buttons: 1 });
        fireEvent.pointerUp(canvas, { clientX: 50, clientY: 50 });

        await waitFor(() => expect(screen.getByRole('button', { name: 'Undo' })).toBeEnabled());

        fireEvent.keyDown(window, { key: 'z', metaKey: true });

        await waitFor(() => expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled());

        expect(screen.getByRole('button', { name: 'Redo' })).toBeEnabled();
    });

    it('keeps the editor under StrictMode and disposes the renderer on unmount', async () => {
        renderer.available = true;

        const { unmount } = await render('en', {}, true);

        expect(renderer.created).toBeGreaterThanOrEqual(1);
        expect(document.querySelector('canvas')).not.toBeNull();
        expect(screen.queryByText('Editor unavailable')).toBeNull();

        const disposed = stubRenderer.dispose.mock.calls.length;

        unmount();

        expect(stubRenderer.dispose.mock.calls.length).toBe(disposed + 1);
    });

    it('draws the overlay over the canvas with the scene size and no pointer events', async () => {
        renderer.available = true;

        const overlay = vi.fn(() => <svg data-testid="ov" />);

        await render('en', { mount: { overlay } });

        const layer = document.querySelector('[data-terrain-overlay]') as HTMLElement;

        expect(layer.contains(screen.getByTestId('ov'))).toBe(true);
        expect(layer.className).toContain('pointer-events-none');
        expect(layer.parentElement?.querySelector('canvas')).not.toBeNull();
        expect(overlay).toHaveBeenCalledWith(expect.objectContaining({ scene: expect.anything() }), {
            size: { w: 100, h: 100 },
        });
    });

    it('enables Save before any edit when the mount starts dirty', async () => {
        renderer.available = true;

        await render('en', { mount: { startDirty: true } });

        expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    });

    it('creates the owner on the first save', async () => {
        renderer.available = true;

        vi.mocked(putTerrainScene).mockRejectedValue(new Error('stop'));

        const ensureOwner = vi.fn(async () => owner);

        await render('en', { owner: undefined, mount: { ensureOwner } });

        const canvas = document.querySelector('canvas') as HTMLCanvasElement;

        vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
            left: 0,
            top: 0,
            width: 100,
            height: 100,
        } as DOMRect);

        fireEvent.pointerDown(canvas, { clientX: 50, clientY: 50, buttons: 1 });
        fireEvent.pointerUp(canvas, { clientX: 50, clientY: 50 });

        const save = screen.getByRole('button', { name: 'Save' });

        await waitFor(() => expect(save).toBeEnabled());

        fireEvent.click(save);

        await waitFor(() => expect(putTerrainScene).toHaveBeenCalled());

        expect(ensureOwner).toHaveBeenCalledTimes(1);
        expect(vi.mocked(putTerrainScene).mock.calls[0][0]).toEqual(owner);
    });
});
