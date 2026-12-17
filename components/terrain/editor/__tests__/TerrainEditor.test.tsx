// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TerrainEditor } from '../TerrainEditor';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import { emptyScene } from '@/lib/utils/terrain/scene';
import type { TerrainOwnerRef } from '@/types/terrain';

enableRealIntl();

const stubRenderer = vi.hoisted(() => ({
    setScene: vi.fn(),
    uploadMasks: vi.fn(),
    setStamps: vi.fn(),
    draw: vi.fn(),
    dispose: vi.fn(),
}));

const renderer = vi.hoisted(() => ({ available: false }));

vi.mock('@/lib/utils/canvas/terrain/renderer', () => ({
    createTerrainRenderer: () => (renderer.available ? stubRenderer : null),
}));

vi.mock('@/lib/api/terrain', () => ({
    putTerrainScene: vi.fn(),
    postTerrainBake: vi.fn(),
    uploadTerrainImage: vi.fn(),
}));

vi.mock('@/lib/utils/common/image-decode', () => ({
    loadImage: () => Promise.reject(new Error('no network')),
}));

const owner: TerrainOwnerRef = { kind: 'world', campaignId: 'c', mapId: 'm' };

const scene = emptyScene('world', { w: 100, h: 100 }, 'color', 1, 'grass');

const render = (locale: 'uk' | 'en' = 'uk') =>
    renderWithIntl(
        <QueryClientProvider client={new QueryClient()}>
            <TerrainEditor owner={owner} mode="world" initialScene={scene} onClose={vi.fn()} />
        </QueryClientProvider>,
        { locale, namespaces: ['common', 'validation', 'terrain'] }
    );

afterEach(() => {
    cleanup();
    renderer.available = false;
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
});
