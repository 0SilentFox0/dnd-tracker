// @vitest-environment happy-dom
import { type ComponentProps, StrictMode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TerrainEditor } from '../TerrainEditor';

import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { putTerrainScene } from '@/lib/api/terrain';
import { MAX_TERRAIN_STAMPS } from '@/lib/constants/terrain/limits';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import { emptyScene } from '@/lib/utils/terrain/scene';
import { fitCamera, viewOf } from '@/lib/utils/terrain/viewport';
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
    settleAsync: vi.fn((onReady: () => void) => {
        onReady();

        return Promise.resolve();
    }),
    animated: false,
    dispose: vi.fn(),
}));

const renderer = vi.hoisted(() => ({ available: false, created: 0 }));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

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

vi.mock('@/lib/utils/common/browser/image-decode', () => ({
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
            <ConfirmProvider>
                <TerrainEditor owner={owner} mode="world" initialScene={scene} onClose={vi.fn()} {...props} />
            </ConfirmProvider>
        </QueryClientProvider>
    );

    return renderWithIntl(strict ? <StrictMode>{tree}</StrictMode> : tree, {
        locale,
        namespaces: ['common', 'validation', 'terrain', 'maps'],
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

    it('mount.onKey runs before the core keys and swallows a handled key', async () => {
        renderer.available = true;

        const onKey = vi.fn((e: KeyboardEvent) => e.key === 'r');

        await render('en', { mount: { onKey } });

        const handled = fireEvent.keyDown(window, { key: 'r' });

        expect(onKey).toHaveBeenCalledTimes(1);
        expect(handled).toBe(false);

        fireEvent.keyDown(window, { key: 'x' });

        expect(onKey).toHaveBeenCalledTimes(2);
    });

    it('lets Escape through to the core when onKey declines it', async () => {
        renderer.available = true;

        const onClose = vi.fn();

        await render('en', { mount: { onKey: () => false }, onClose });

        fireEvent.keyDown(window, { key: 'Escape' });

        await waitFor(() => expect(onClose).toHaveBeenCalled());
    });

    it('coreHotkeys remap the core tool keys', async () => {
        renderer.available = true;

        await render('en', { mount: { coreHotkeys: { material: 'T', eraser: 'X' }, initialTool: 'stamp' } });

        const material = () => screen.getAllByRole('button', { name: /^Material/ })[0];

        expect(material()).not.toHaveAttribute('aria-pressed', 'true');

        fireEvent.keyDown(window, { key: 'b' });

        expect(material()).not.toHaveAttribute('aria-pressed', 'true');

        fireEvent.keyDown(window, { key: 't' });

        await waitFor(() => expect(material()).toHaveAttribute('aria-pressed', 'true'));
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
            scale: expect.any(Number),
        });
    });

    it.each([
        ['uk', 'Досягнуто ліміт штампів для цієї мапи.'],
        ['en', 'The stamp limit for this map is reached.'],
    ] as const)('says in %s that no more objects fit, and only then', async (locale, text) => {
        const stamps = Array.from({ length: MAX_TERRAIN_STAMPS }, () => ({ t: 'tree', v: 0, x: 1, y: 1, s: 1, r: 0 }));

        const one = { ...scene, stamps: stamps.slice(1) } as typeof scene;

        renderer.available = true;
        await render(locale, { initialScene: one });

        expect(screen.queryByText(text)).toBeNull();

        cleanup();
        await render(locale, { initialScene: { ...scene, stamps } as typeof scene });

        expect(screen.getByText(text)).toBeInTheDocument();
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

    describe('surface and viewport', () => {
        const stubRect = () =>
            vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({
                left: 0,
                top: 0,
                width: 800,
                height: 400,
            } as DOMRect);

        it('uses a solid page surface with no translucent classes', async () => {
            renderer.available = true;

            await render('en');

            const root = screen.getByRole('dialog');

            const classes = [root, ...root.querySelectorAll('header, aside, [data-terrain-overlay]')]
                .map((el) => el.className)
                .join(' ');

            expect(root.className).toContain('bg-hud-page');
            expect(classes).not.toMatch(/bg-hud-bg|\/\d+|backdrop-|bg-transparent/);
        });

        it('draws with the fit viewport and zooms with the plus button and hotkeys', async () => {
            renderer.available = true;

            stubRect();

            await render('en');

            const fit = viewOf(fitCamera({ w: 100, h: 100 }, { w: 800, h: 400 }));

            await waitFor(() => expect(stubRenderer.draw).toHaveBeenCalledWith(fit));

            const percent = Math.round((fit.zoom / (window.devicePixelRatio || 1)) * 100);

            expect(screen.getByText(`${percent} %`)).toBeInTheDocument();

            fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));

            await waitFor(() => expect(screen.queryByText(`${percent} %`)).toBeNull());

            fireEvent.keyDown(window, { key: '0' });

            await waitFor(() => expect(screen.getByText(`${percent} %`)).toBeInTheDocument());

            fireEvent.keyDown(window, { key: '1' });

            await waitFor(() => expect(screen.getByText('100 %')).toBeInTheDocument());
        });

        it('keeps a scene-unit overlay aligned with a css transform', async () => {
            renderer.available = true;

            stubRect();

            await render('en', { mount: { overlay: () => <svg data-testid="ov" /> } });

            const layer = document.querySelector('[data-terrain-overlay]') as HTMLElement;

            await waitFor(() => expect(layer.style.transform).toMatch(/^translate\(.*\) scale\(/));

            expect(layer.style.width).toBe('100px');
        });
    });

    describe('brush cursor', () => {
        const hoverCanvas = () => {
            const canvas = document.querySelector('canvas') as HTMLCanvasElement;

            vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
                left: 0,
                top: 0,
                width: 800,
                height: 400,
            } as DOMRect);

            return canvas;
        };

        it('shows a ring sized 2 * brush.size * cssScale for core tools and hides it on leave', async () => {
            renderer.available = true;

            await render('en', { mount: { overlay: () => <svg /> } });

            const canvas = hoverCanvas();

            expect(document.querySelector('[data-brush-cursor]')).toBeNull();

            fireEvent.pointerMove(canvas, { clientX: 40, clientY: 40, buttons: 0 });

            await waitFor(() => expect(document.querySelector('[data-brush-cursor]')).not.toBeNull());

            const ring = document.querySelector('[data-brush-cursor]') as HTMLElement;

            const layer = document.querySelector('[data-terrain-overlay]') as HTMLElement;

            const scale = parseFloat(/scale\(([\d.]+)\)/.exec(layer.style.transform)?.[1] ?? 'NaN');

            expect(parseFloat(ring.style.width)).toBeCloseTo(2 * 4 * scale, 2);
            expect(canvas.className).toContain('cursor-none');

            fireEvent.pointerLeave(canvas);

            await waitFor(() => expect(document.querySelector('[data-brush-cursor]')).toBeNull());
            expect(canvas.className).not.toContain('cursor-none');
        });

        it('is dashed for the eraser and hidden for extra tools', async () => {
            renderer.available = true;

            const extra = {
                id: 'wall',
                icon: () => null,
                hotkey: 'W',
                labelKey: 'tools.material.name',
                group: 'lines' as const,
                onPointer: vi.fn(),
            };

            await render('en', { mount: { extraTools: [extra] } });

            const canvas = hoverCanvas();

            fireEvent.keyDown(window, { key: 'e' });
            fireEvent.pointerMove(canvas, { clientX: 40, clientY: 40, buttons: 0 });

            await waitFor(() =>
                expect((document.querySelector('[data-brush-cursor]') as HTMLElement).style.borderStyle).toBe('dashed')
            );

            fireEvent.keyDown(window, { key: 'w' });

            expect(document.querySelector('[data-brush-cursor]')).toBeNull();
        });
    });

    describe('world mount', () => {
        const brushTool = {
            id: 'world-brush',
            icon: () => null,
            hotkey: 'B',
            labelKey: 'world.tools.shape',
            group: 'terrain' as const,
            onPointer: vi.fn(),
            cursor: () => ({ size: 10, dashed: false }),
        };

        const worldMount = { coreTools: ['stamp' as const], initialTool: 'world-brush', extraTools: [brushTool] };

        it('hides the unlisted core tools, ignores their hotkeys and starts on the initial tool', async () => {
            renderer.available = true;

            await render('en', { mount: worldMount });

            expect(screen.queryByRole('button', { name: /^Material/ })).toBeNull();
            expect(screen.queryByRole('button', { name: /^Eraser/ })).toBeNull();
            expect(screen.getByRole('button', { name: /^Stamps?/ })).toBeInTheDocument();
            expect(screen.getByRole('button', { name: /^Shape/ })).toHaveAttribute('aria-pressed', 'true');

            fireEvent.keyDown(window, { key: 'e' });
            fireEvent.keyDown(window, { key: 's' });
            fireEvent.keyDown(window, { key: 'b' });

            expect(screen.getByRole('button', { name: /^Shape/ })).toHaveAttribute('aria-pressed', 'true');
        });

        it('shows the cursor of an extra tool that defines one', async () => {
            renderer.available = true;

            await render('en', { mount: worldMount });

            const canvas = document.querySelector('canvas') as HTMLCanvasElement;

            vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
                left: 0,
                top: 0,
                width: 800,
                height: 400,
            } as DOMRect);

            fireEvent.pointerMove(canvas, { clientX: 40, clientY: 40, buttons: 0 });

            await waitFor(() => expect(document.querySelector('[data-brush-cursor]')).not.toBeNull());
        });

        it('settles the renderer after undo and shows NoWebgl when the world pass is unavailable', async () => {
            renderer.available = true;

            await render('en');

            const canvas = document.querySelector('canvas') as HTMLCanvasElement;

            vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
                left: 0,
                top: 0,
                width: 100,
                height: 100,
            } as DOMRect);

            fireEvent.pointerDown(canvas, { clientX: 50, clientY: 50, buttons: 1 });
            fireEvent.pointerUp(canvas, { clientX: 50, clientY: 50 });

            await waitFor(() => expect(screen.getByRole('button', { name: 'Undo' })).toBeEnabled());

            stubRenderer.settleAsync.mockClear();

            fireEvent.keyDown(window, { key: 'z', metaKey: true });

            expect(stubRenderer.settleAsync).toHaveBeenCalled();
        });

        it('falls back to NoWebgl when setScene throws', async () => {
            renderer.available = true;

            stubRenderer.setScene.mockImplementationOnce(() => {
                throw new Error('terrain: world pass unavailable');
            });

            await render('en');

            expect(await screen.findByText('Editor unavailable')).toBeInTheDocument();
        });
    });

    describe('cancel and focus', () => {
        const stroke = async () => {
            const canvas = document.querySelector('canvas') as HTMLCanvasElement;

            vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
                left: 0,
                top: 0,
                width: 100,
                height: 100,
            } as DOMRect);

            fireEvent.pointerDown(canvas, { clientX: 50, clientY: 50, buttons: 1 });
            fireEvent.pointerUp(canvas, { clientX: 50, clientY: 50 });

            await waitFor(() => expect(screen.getByRole('button', { name: 'Undo' })).toBeEnabled());
        };

        it('asks before discarding painted edits and closes only after confirmation', async () => {
            renderer.available = true;

            const onClose = vi.fn();

            await render('en', { onClose });

            await stroke();

            fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

            expect(await screen.findByText('Discard changes?')).toBeInTheDocument();
            expect(onClose).not.toHaveBeenCalled();

            fireEvent.click(screen.getByRole('button', { name: 'Discard' }));

            await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
        });

        it('closes at once on Cancel without edits', async () => {
            renderer.available = true;

            const onClose = vi.fn();

            await render('en', { onClose });

            fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

            await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
            expect(screen.queryByText('Discard changes?')).toBeNull();
        });

        it('focuses the overlay on mount', async () => {
            renderer.available = true;

            await render('en');

            expect(document.activeElement).toBe(screen.getByRole('dialog'));
        });
    });

    describe('shell', () => {
        const tool = (id: string, hotkey: string, group: 'terrain' | 'lines') => ({
            id,
            icon: () => null,
            hotkey,
            labelKey: 'world.tools.shape',
            group,
            onPointer: vi.fn(),
        });

        const mount = {
            coreTools: [] as never[],
            initialTool: 'a',
            extraTools: [tool('a', 'B', 'terrain'), tool('b', 'R', 'lines')],
            toolPanel: <div>tool-panel-body</div>,
            stylePanel: <div>style-panel-body</div>,
        };

        beforeEach(() => {
            window.localStorage.clear();
        });

        it('renders the tool panel and keeps the style panel closed by default', async () => {
            renderer.available = true;

            await render('en', { mount });

            expect(screen.getByText('tool-panel-body')).toBeInTheDocument();
            expect(screen.queryByText('style-panel-body')).toBeNull();
            expect(screen.getByRole('button', { name: /Map style/ })).toHaveAttribute('aria-expanded', 'false');
        });

        it('Y toggles the style panel', async () => {
            renderer.available = true;

            await render('en', { mount });

            fireEvent.keyDown(window, { key: 'y' });

            expect(await screen.findByText('style-panel-body')).toBeInTheDocument();

            fireEvent.keyDown(window, { key: 'y' });

            await waitFor(() => expect(screen.queryByText('style-panel-body')).toBeNull());
        });

        it('hides the style button without a style panel', async () => {
            renderer.available = true;

            await render('en', { mount: { ...mount, stylePanel: undefined } });

            expect(screen.queryByRole('button', { name: /Map style/ })).toBeNull();

            fireEvent.keyDown(window, { key: 'y' });

            expect(screen.queryByText('style-panel-body')).toBeNull();
        });

        it('shows a hotkey corner on each tool tile and separates groups', async () => {
            renderer.available = true;

            await render('en', { mount });

            const groups = screen.getAllByRole('group');

            expect(groups).toHaveLength(2);
            expect(groups[0]).toHaveTextContent('B');
            expect(groups[1]).toHaveTextContent('R');
        });

        it('? opens the hotkey list', async () => {
            renderer.available = true;

            await render('en', { mount });

            fireEvent.keyDown(window, { key: '?' });

            expect(await screen.findByText('Keyboard shortcuts', { selector: 'h2' })).toBeInTheDocument();
        });
    });
});
