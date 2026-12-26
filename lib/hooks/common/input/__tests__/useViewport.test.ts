// @vitest-environment happy-dom
import type { PointerEvent } from 'react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { DRAG_THRESHOLD, useViewport } from '../useViewport';

function setup(options?: Parameters<typeof useViewport>[0]) {
    const el = document.createElement('div');

    el.getBoundingClientRect = () => ({
        left: 0,
        top: 0,
        width: 400,
        height: 300,
        right: 400,
        bottom: 300,
        x: 0,
        y: 0,
        toJSON: () => ({}),
    });

    const hook = renderHook(() => {
        const v = useViewport(options);

        v.containerRef.current = el;

        return v;
    });

    hook.rerender();

    return { ...hook, el };
}

const wheel = (el: HTMLElement, deltaY: number) =>
    el.dispatchEvent(
        // happy-dom's WheelEvent keeps no pointer position
        Object.assign(new WheelEvent('wheel', { deltaY, cancelable: true }), { clientX: 200, clientY: 150 })
    );

const ptr = (type: 'onPointerDown' | 'onPointerMove', x: number, y: number) =>
    ({
        pointerId: 1,
        clientX: x,
        clientY: y,
        currentTarget: {
            getBoundingClientRect: () => ({
                left: 0,
                top: 0,
                width: 400,
                height: 300,
            }),
        },
    }) as unknown as PointerEvent<HTMLElement> & { type: typeof type };

describe('useViewport', () => {
    it('wheel zoom stops at maxZoom option', () => {
        const { result, el } = setup({ maxZoom: 8 });

        act(() => {
            for (let i = 0; i < 30; i++) wheel(el, -100);
        });

        expect(result.current.zoom).toBe(8);
    });

    it('default max zoom stays 3', () => {
        const { result, el } = setup();

        act(() => {
            for (let i = 0; i < 30; i++) wheel(el, -100);
        });

        expect(result.current.zoom).toBe(3);
    });

    it('zoomBy never goes below minZoom', () => {
        const { result } = setup({ minZoom: 0.5 });

        act(() => result.current.zoomBy(0.1));

        expect(result.current.zoom).toBe(0.5);
    });

    it('wasDragged ignores small moves and detects 10px', () => {
        const { result } = setup();

        act(() =>
            result.current.bind.onPointerDown(ptr('onPointerDown', 100, 100))
        );
        act(() =>
            result.current.bind.onPointerMove(
                ptr('onPointerMove', 100 + DRAG_THRESHOLD - 1, 100)
            )
        );

        expect(result.current.wasDragged()).toBe(false);

        act(() =>
            result.current.bind.onPointerMove(ptr('onPointerMove', 110, 100))
        );

        expect(result.current.wasDragged()).toBe(true);
    });

    it('rescale multiplies the offset and keeps the zoom', () => {
        const { result } = setup();

        act(() => result.current.focusOn(0.2, 0.3, 2));

        const { x, y } = result.current.offset;

        act(() => result.current.rescale(0.5));

        expect(result.current.zoom).toBe(2);
        expect(result.current.offset.x).toBeCloseTo(x * 0.5);
        expect(result.current.offset.y).toBeCloseTo(y * 0.5);
    });

    it('focusOn with zoom 1 keeps the current zoom', () => {
        const { result } = setup();

        act(() => result.current.focusOn(0.2, 0.3, 2));
        act(() => result.current.focusOn(0.8, 0.7, 1));

        expect(result.current.zoom).toBe(2);
    });
});

describe('useViewport: the edge rule', () => {
    const swipe = (el: HTMLElement, deltaX: number) =>
        el.dispatchEvent(new WheelEvent('wheel', { deltaX, deltaY: 0, cancelable: true }));

    it('a sideways swipe pans a zoomed map and keeps the zoom', () => {
        const { result, el } = setup();

        act(() => {
            wheel(el, -100);
        });

        const before = result.current;

        act(() => {
            swipe(el, 30);
        });

        expect(result.current.zoom).toBe(before.zoom);
        expect(result.current.offset.x).toBeCloseTo(before.offset.x - 30);
    });

    it('brings an edge to the middle of the sheet', () => {
        const { result, el } = setup({ maxZoom: 3 });

        act(() => {
            for (let i = 0; i < 30; i++) wheel(el, -100);
        });
        act(() => result.current.panBy(1e5, -1e5));

        expect(result.current.offset).toEqual({ x: 200, y: 150 - 900 });
    });
});

describe('useViewport: two fingers', () => {
    const finger = (pointerId: number, clientX: number) =>
        ({
            pointerId,
            clientX,
            clientY: 150,
            currentTarget: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 300 }) },
        }) as unknown as PointerEvent<HTMLElement>;

    it('move the map with them, not only zoom it', () => {
        const { result, el } = setup();

        act(() => {
            for (let i = 0; i < 8; i++) wheel(el, -100);
        });

        const before = result.current.offset.x;

        act(() => {
            const { onPointerDown, onPointerMove } = result.current.bind;

            onPointerDown(finger(1, 150));
            onPointerDown(finger(2, 250));
            onPointerMove(finger(1, 150));
            // both move 30px to the side, the gap is the same at the end of the step
            onPointerMove(finger(1, 180));
            onPointerMove(finger(2, 280));
        });

        expect(result.current.offset.x).toBeCloseTo(before + 30, 0);
    });
});

describe('useViewport: a pinch out to the whole map', () => {
    const finger = (pointerId: number, clientX: number) =>
        ({
            pointerId,
            clientX,
            clientY: 150,
            currentTarget: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 300 }) },
        }) as unknown as PointerEvent<HTMLElement>;

    it('ends centred though the fingers drift on the way', () => {
        const { result } = setup({ minZoom: 0.5, crop: { x: 0, y: 0 } });

        act(() => {
            const { onPointerDown, onPointerMove } = result.current.bind;

            onPointerDown(finger(1, 50));
            onPointerDown(finger(2, 350));

            for (let i = 1; i <= 10; i++) {
                onPointerMove(finger(1, 50 + i * 18));
                onPointerMove(finger(2, 350 - i * 10));
            }
        });

        expect(result.current.zoom).toBe(0.5);
        expect(result.current.offset).toEqual({ x: 100, y: 75 });
    });
});
