// @vitest-environment happy-dom
import { createRef, Profiler } from 'react';
import { cleanup, createEvent, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TerrainCanvas } from '../TerrainCanvas';

import type { TerrainViewport } from '@/lib/hooks/terrain';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

enableRealIntl();

afterEach(cleanup);

async function setup(loading = false, cursor: { size: number; dashed: boolean } | null = null) {
    const rendered = vi.fn();

    const pointer = { down: vi.fn(), move: vi.fn(), up: vi.fn(), cancel: vi.fn(), hover: vi.fn() };

    const viewport = {
        view: { x: 0, y: 0, zoom: 1 },
        cssScale: 1,
        spaceHeld: false,
        toScenePoint: (e: { clientX: number; clientY: number }) => ({ x: e.clientX, y: e.clientY }),
        gestures: { panStart: () => false, panMove: () => false, panEnd: () => false },
        zoomBy: vi.fn(),
        fit: vi.fn(),
        actual: vi.fn(),
    } as unknown as TerrainViewport;

    await renderWithIntl(
        <Profiler id="canvas" onRender={rendered}>
            <TerrainCanvas canvasRef={createRef()} size={{ w: 100, h: 100 }} pointer={pointer} viewport={viewport} cursor={cursor} cover={loading ? 'loading' : undefined} />
        </Profiler>,
        { locale: 'en', namespaces: ['common', 'terrain'] }
    );

    const canvas = document.querySelector('canvas');

    if (!canvas) throw new Error('no canvas');

    return { canvas, pointer, rendered };
}

describe('TerrainCanvas', () => {
    it('hands every point of a held move to the tool, also the ones the browser packed together', async () => {
        const { canvas, pointer } = await setup();

        fireEvent.pointerDown(canvas, { clientX: 10, clientY: 10, buttons: 1 });

        const move = createEvent.pointerMove(canvas, { clientX: 30, clientY: 10, buttons: 1 });

        Object.defineProperty(move, 'getCoalescedEvents', { value: () => [15, 20, 30].map((clientX) => ({ clientX, clientY: 10 })) });
        fireEvent(canvas, move);
        fireEvent.pointerUp(canvas, { clientX: 30, clientY: 10 });

        expect(pointer.move.mock.calls.map(([p]) => p.x)).toEqual([15, 20, 30]);
        expect(pointer.up).toHaveBeenCalledTimes(1);
    });

    it('moves the ring of the brush with the pointer and renders nothing for it', async () => {
        const { canvas, rendered } = await setup(false, { size: 12, dashed: false });

        const ring = () => document.querySelector<HTMLElement>('[data-brush-cursor]');

        expect(ring()).toBeNull();

        fireEvent.pointerMove(canvas, { clientX: 10, clientY: 20, buttons: 0 });

        expect(ring()?.style.transform).toContain('translate(10px, 20px)');

        // React renders once more to see that a repeated value changes nothing
        fireEvent.pointerMove(canvas, { clientX: 11, clientY: 20, buttons: 0 });
        rendered.mockClear();

        for (let x = 12; x < 40; x++) fireEvent.pointerMove(canvas, { clientX: x, clientY: 25, buttons: 1 });

        expect(rendered).not.toHaveBeenCalled();
        expect(ring()?.style.transform).toContain('translate(39px, 25px)');

        fireEvent.pointerLeave(canvas);

        expect(ring()).toBeNull();
    });

    it('does not let the browser start a drag of its own, which would cut the stroke', async () => {
        const { canvas } = await setup();

        const drag = createEvent.dragStart(canvas);

        fireEvent(canvas, drag);

        expect(drag.defaultPrevented).toBe(true);
    });

    it('says that the map is being drawn until the first picture', async () => {
        await setup(true);

        expect(screen.getByRole('status').textContent).toBe('Drawing the map…');

        cleanup();
        await setup(false);

        expect(screen.queryByRole('status')).toBeNull();
    });
});
