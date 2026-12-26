// @vitest-environment happy-dom
import type { PointerEvent } from 'react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useViewport, type ViewportOptions } from '../useViewport';

const BOX = { left: 10, top: 20, width: 400, height: 300 };

const round = (v: number) => Math.round(v * 1e6) / 1e6 + 0;

function play(options: ViewportOptions, later: ViewportOptions) {
    const el = document.createElement('div');

    el.getBoundingClientRect = () => BOX as DOMRect;

    const containerRef = { current: el };

    const { result, rerender } = renderHook(
        (props: ViewportOptions) => useViewport({ containerRef, ...props }),
        { initialProps: options }
    );

    const steps: Record<string, unknown> = {};

    const step = (name: string, run: () => void) => {
        act(run);

        const { zoom, offset } = result.current;

        steps[name] = [round(zoom), round(offset.x), round(offset.y)];
    };

    const wheel = (deltaY: number, clientX: number, clientY: number) =>
        el.dispatchEvent(
            Object.assign(new Event('wheel', { cancelable: true }), { deltaY, clientX, clientY })
        );

    const at = (pointerId: number, clientX: number, clientY: number) =>
        ({ pointerId, clientX, clientY, currentTarget: el }) as unknown as PointerEvent<Element>;

    const { onPointerDown, onPointerMove, onPointerUp } = result.current.bind;

    const drag = (from: [number, number], ...path: [number, number][]) => {
        onPointerDown(at(1, ...from));

        for (const p of path) onPointerMove(at(1, ...p));

        onPointerUp(at(1, ...path[path.length - 1]));
    };

    step('opened', () => undefined);
    step('pan before any zoom', () => drag([100, 100], [140, 90], [180, 60]));
    step('wheel in twice', () => {
        wheel(-100, 130, 220);
        wheel(-100, 390, 40);
    });
    step('pan', () => drag([200, 200], [190, 170], [150, 160]));
    step('pan past the far edge', () => drag([300, 300], [-900, -900]));
    step('wheel out', () => wheel(100, 50, 60));
    step('pinch out and move', () => {
        onPointerDown(at(1, 100, 100));
        onPointerDown(at(2, 200, 200));
        onPointerMove(at(1, 90, 80));
        onPointerMove(at(2, 260, 240));
        onPointerMove(at(1, 60, 50));
        onPointerUp(at(1, 60, 50));
        onPointerUp(at(2, 260, 240));
    });
    step('zoom button', () => result.current.zoomBy(1.3));
    step('focus on a point', () => result.current.focusOn(0.2, 0.7, 2.5));
    step('focus near a corner keeps the zoom', () => result.current.focusOn(0.98, 0.02, 1));
    step('the sheet gets narrower', () => result.current.rescale(0.7));
    step('wheel to the upper limit', () => {
        for (let i = 0; i < 20; i++) wheel(-100, 77, 211);
    });
    step('other limits', () => rerender(later));
    step('the sheet gets wider', () => result.current.rescale(1.4));
    step('wheel to the lower limit', () => {
        for (let i = 0; i < 40; i++) wheel(100, 300, 90);
    });
    step('pan at the lower limit', () => drag([100, 100], [160, 150]));
    step('reset', () => result.current.reset());

    return steps;
}

describe('useViewport: the whole life of the view', () => {
    it('a map that fits its sheet', () => {
        expect(play({}, { maxZoom: 5 })).toMatchSnapshot();
    });

    it('a map cropped by its sheet', () => {
        expect(
            play(
                { minZoom: 1, maxZoom: 8, crop: { x: 50, y: 0 } },
                { minZoom: 0.6, maxZoom: 8, crop: { x: 80, y: 30 } }
            )
        ).toMatchSnapshot();
    });

    it('a map smaller than its sheet', () => {
        expect(play({ minZoom: 0.5 }, { minZoom: 0.8, maxZoom: 2 })).toMatchSnapshot();
    });
});
