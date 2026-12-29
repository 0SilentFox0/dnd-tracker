/**
 * @vitest-environment happy-dom
 */
import { cleanup, fireEvent, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useZoomAnchor } from '../useZoomAnchor';

const SCREEN = { w: 1000, h: 600 };

const zoomTo = vi.fn();

/** A 500×300 scroller over a stage drawn at `scale`, both at the window's corner */
function setup(selected?: { x: number; y: number; w: number; h: number }) {
    const box = document.createElement('div');

    const stage = document.createElement('div');

    const scale = { current: 0.5 };

    Object.defineProperties(box, {
        clientWidth: { value: 500 },
        clientHeight: { value: 300 },
    });
    box.getBoundingClientRect = () => new DOMRect(0, 0, 500, 300);
    stage.getBoundingClientRect = () =>
        new DOMRect(
            -box.scrollLeft,
            -box.scrollTop,
            SCREEN.w * scale.current,
            SCREEN.h * scale.current
        );

    const stageRef = { current: stage };

    const hook = renderHook(
        ({ zoom }) => {
            scale.current = 0.5 * zoom;

            const anchor = useZoomAnchor({
                stage: stageRef,
                scale: scale.current,
                zoom,
                screen: SCREEN,
                zoomTo,
                selected: selected && { id: 'dm', px: selected },
            });

            anchor.ref.current = box;

            return anchor;
        },
        { initialProps: { zoom: 1 } }
    );

    return { box, hook };
}

afterEach(() => {
    cleanup();
    zoomTo.mockClear();
});

describe('useZoomAnchor', () => {
    it('keeps the middle of the screen in the middle', () => {
        const { box, hook } = setup();

        hook.rerender({ zoom: 2 });

        expect([box.scrollLeft, box.scrollTop]).toEqual([250, 150]);
    });

    it('keeps the point the person scrolled to', () => {
        const { box, hook } = setup();

        hook.rerender({ zoom: 2 });
        box.scrollLeft = 350;
        hook.result.current.onScroll();
        hook.rerender({ zoom: 1.5 });

        // screen x 600 of the 1000, at 0.75 px each, less half of the scroller
        expect(box.scrollLeft).toBe(200);
    });

    it('zooms by Ctrl+wheel and leaves a plain wheel to scrolling', () => {
        const box = document.createElement('div');

        const stage = document.createElement('div');

        renderHook(() => {
            const anchor = useZoomAnchor({
                stage: { current: stage },
                scale: 1,
                zoom: 1,
                screen: SCREEN,
                zoomTo,
            });

            anchor.ref.current = box;
        });

        fireEvent.wheel(box, { deltaY: -100 });
        expect(zoomTo).not.toHaveBeenCalled();

        // happy-dom's WheelEvent drops the modifier keys
        const chord = new WheelEvent('wheel', { deltaY: -100 });

        Object.defineProperty(chord, 'ctrlKey', { value: true });
        fireEvent(box, chord);
        expect(zoomTo.mock.calls[0][0]).toBeGreaterThan(1);
    });

    it('centres the selected block', () => {
        const { box, hook } = setup({ x: 700, y: 400, w: 100, h: 100 });

        hook.rerender({ zoom: 2 });

        expect([box.scrollLeft, box.scrollTop]).toEqual([500, 300]);
    });
});
