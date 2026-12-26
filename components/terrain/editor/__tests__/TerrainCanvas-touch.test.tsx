// @vitest-environment happy-dom
import { useEffect, useRef } from 'react';
import { cleanup, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TerrainCanvas } from '../TerrainCanvas';

import type { TerrainViewport } from '@/lib/hooks/terrain';
import { useTerrainViewport } from '@/lib/hooks/terrain/render/useTerrainViewport';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

enableRealIntl();

const pointer = { down: vi.fn(), move: vi.fn(), up: vi.fn(), cancel: vi.fn(), hover: vi.fn() };

const scene = { w: 800, h: 600 };

let viewport: TerrainViewport;

function Editor() {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const current = useTerrainViewport({ canvasRef, scene, onChange: () => undefined, strokeActive: () => false });

    useEffect(() => {
        viewport = current;
    });

    return <TerrainCanvas canvasRef={canvasRef} size={scene} pointer={pointer} viewport={current} cursor={null} />;
}

async function setup() {
    await renderWithIntl(<Editor />, { locale: 'en', namespaces: ['common', 'terrain'] });

    const canvas = document.querySelector('canvas')!;

    const send = (type: 'pointerDown' | 'pointerMove' | 'pointerUp' | 'pointerCancel', pointerId: number, x: number, y: number, pointerType = 'touch') =>
        fireEvent[type](canvas, { pointerId, pointerType, button: 0, buttons: 1, clientX: x, clientY: y });

    /** The scene point under a place of the canvas. */
    const under = (x: number, y: number) => viewport.toScenePoint({ clientX: x, clientY: y });

    return { send, under };
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 800, height: 600 } as DOMRect);
});

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

describe('TerrainCanvas on a touch screen', () => {
    it('draws with one finger', async () => {
        const { send } = await setup();

        send('pointerDown', 1, 100, 100);
        send('pointerMove', 1, 140, 100);
        send('pointerUp', 1, 140, 100);

        expect(pointer.down).toHaveBeenCalledTimes(1);
        expect(pointer.move).toHaveBeenCalledTimes(1);
        expect(pointer.up).toHaveBeenCalledTimes(1);
        expect(pointer.cancel).not.toHaveBeenCalled();
    });

    it('takes the stroke back when a second finger lands, then zooms around the fingers and moves with them', async () => {
        const { send, under } = await setup();

        send('pointerDown', 1, 300, 300);
        send('pointerDown', 2, 500, 300);

        expect(pointer.down).toHaveBeenCalledTimes(1);
        expect(pointer.cancel).toHaveBeenCalledTimes(1);

        const held = under(400, 300);

        const fitted = viewport.view.zoom;

        send('pointerMove', 1, 300, 300);
        send('pointerMove', 2, 700, 300);

        expect(viewport.view.zoom).toBeCloseTo(fitted * 2);
        // the fingers now have their middle at 500, 300
        expect(under(500, 300).x).toBeCloseTo(held.x, 0);
        expect(under(500, 300).y).toBeCloseTo(held.y, 0);

        send('pointerUp', 2, 700, 300);
        send('pointerMove', 1, 350, 320);
        send('pointerUp', 1, 350, 320);

        expect(pointer.move).not.toHaveBeenCalled();
        expect(pointer.up).not.toHaveBeenCalled();
        expect(pointer.down).toHaveBeenCalledTimes(1);
    });

    it('draws again with the next single finger', async () => {
        const { send } = await setup();

        send('pointerDown', 1, 300, 300);
        send('pointerDown', 2, 500, 300);
        send('pointerCancel', 1, 300, 300);
        send('pointerCancel', 2, 500, 300);
        send('pointerDown', 3, 100, 100);
        send('pointerUp', 3, 100, 100);

        expect(pointer.down).toHaveBeenCalledTimes(2);
        expect(pointer.up).toHaveBeenCalledTimes(1);
    });

    it('a pen keeps drawing while the hand rests on the screen', async () => {
        const { send } = await setup();

        const before = viewport.view;

        send('pointerDown', 1, 100, 100, 'pen');
        send('pointerDown', 2, 500, 500);
        send('pointerDown', 3, 560, 520);
        send('pointerMove', 2, 600, 500);
        send('pointerMove', 1, 140, 100, 'pen');
        send('pointerUp', 2, 600, 500);
        send('pointerUp', 1, 140, 100, 'pen');

        expect(pointer.down).toHaveBeenCalledTimes(1);
        expect(pointer.move).toHaveBeenCalledTimes(1);
        expect(pointer.up).toHaveBeenCalledTimes(1);
        expect(pointer.cancel).not.toHaveBeenCalled();
        expect(viewport.view).toEqual(before);
    });

    it('a pen that follows the palm takes over', async () => {
        const { send } = await setup();

        send('pointerDown', 1, 500, 500);
        send('pointerDown', 2, 100, 100, 'pen');
        send('pointerMove', 1, 520, 500);
        send('pointerUp', 1, 520, 500);
        send('pointerUp', 2, 100, 100, 'pen');

        expect(pointer.cancel).toHaveBeenCalledTimes(1);
        expect(pointer.down).toHaveBeenCalledTimes(2);
        expect(pointer.move).not.toHaveBeenCalled();
        expect(pointer.up).toHaveBeenCalledTimes(1);
    });
});
