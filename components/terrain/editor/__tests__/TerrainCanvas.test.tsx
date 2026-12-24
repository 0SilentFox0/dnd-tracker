// @vitest-environment happy-dom
import { createRef } from 'react';
import { cleanup, createEvent, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TerrainCanvas } from '../TerrainCanvas';

import type { TerrainViewport } from '@/lib/hooks/terrain';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

enableRealIntl();

afterEach(cleanup);

async function setup(loading = false) {
    const pointer = { down: vi.fn(), move: vi.fn(), up: vi.fn(), hover: vi.fn() };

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
        <TerrainCanvas canvasRef={createRef()} size={{ w: 100, h: 100 }} pointer={pointer} viewport={viewport} cursor={null} cover={loading ? 'loading' : undefined} />,
        { locale: 'en', namespaces: ['common', 'terrain'] }
    );

    const canvas = document.querySelector('canvas');

    if (!canvas) throw new Error('no canvas');

    return { canvas, pointer };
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
