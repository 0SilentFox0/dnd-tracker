// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useTerrainViewport } from '../useTerrainViewport';

import { fitCamera, viewOf } from '@/lib/utils/terrain/viewport';

const scene = { w: 1000, h: 1000 };

const backing = { w: 2000, h: 1000 };

let canvas: HTMLCanvasElement;

beforeEach(() => {
    vi.stubGlobal('devicePixelRatio', 2);

    canvas = document.createElement('canvas');

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
        left: 0,
        top: 0,
        width: 1000,
        height: 500,
    } as DOMRect);
});

afterEach(() => vi.unstubAllGlobals());

const setup = (strokeActive = () => false) => {
    const onChange = vi.fn();

    const hook = renderHook(() =>
        useTerrainViewport({ canvasRef: { current: canvas }, scene, onChange, strokeActive })
    );

    return { hook, onChange };
};

describe('useTerrainViewport', () => {
    it('starts at the fit viewport and sizes the backing store by dpr', () => {
        const { hook, onChange } = setup();

        expect(hook.result.current.view).toEqual(viewOf(fitCamera(scene, backing)));
        expect(canvas.width).toBe(2000);
        expect(canvas.height).toBe(1000);
        expect(hook.result.current.cssScale).toBeCloseTo(hook.result.current.view.zoom / 2);
        expect(onChange).toHaveBeenCalled();
    });

    it('pans, and does not zoom, on a sideways swipe of a trackpad', () => {
        const { hook } = setup();

        const before = hook.result.current.view;

        act(() =>
            hook.result.current.gestures.onWheel({ clientX: 250, clientY: 125, deltaX: 40, deltaY: 0, deltaMode: 0, preventDefault: vi.fn() })
        );

        expect(hook.result.current.view.zoom).toBe(before.zoom);
        // 40 css px are 80 backing px at dpr 2
        expect(hook.result.current.view.x).toBeCloseTo(before.x + 80 / before.zoom);
    });

    it('takes the swipe from an event whose fields live on its prototype, as in a browser', () => {
        const { hook } = setup();

        const before = hook.result.current.view;

        class DomWheel {
            get clientX() {
                return 250;
            }
            get clientY() {
                return 125;
            }
            get deltaX() {
                return 40;
            }
            get deltaY() {
                return 0;
            }
            get deltaMode() {
                return 0;
            }
            preventDefault() {}
        }

        act(() => hook.result.current.gestures.onWheel(new DomWheel()));

        expect(hook.result.current.view.x).toBeCloseTo(before.x + 80 / before.zoom);
    });

    it('zooms around the pointer on a wheel notch', () => {
        const { hook } = setup();

        const before = hook.result.current.view;

        const anchor = { clientX: 250, clientY: 125 };

        const sceneBefore = hook.result.current.toScenePoint(anchor);

        act(() => hook.result.current.gestures.onWheel({ ...anchor, deltaY: -100, deltaMode: 0, preventDefault: vi.fn() }));

        expect(hook.result.current.view.zoom).toBeCloseTo(before.zoom * 2 ** 0.2);

        const sceneAfter = hook.result.current.toScenePoint(anchor);

        expect(sceneAfter.x).toBeCloseTo(sceneBefore.x);
        expect(sceneAfter.y).toBeCloseTo(sceneBefore.y);
    });

    it('takes lines for lines (Firefox) and caps one event at 120 px', () => {
        const { hook } = setup();

        const factorOf = (deltaY: number, deltaMode: number) => {
            const before = hook.result.current.view.zoom;

            act(() =>
                hook.result.current.gestures.onWheel({ clientX: 250, clientY: 125, deltaY, deltaMode, preventDefault: vi.fn() })
            );

            return hook.result.current.view.zoom / before;
        };

        expect(factorOf(-3, 1)).toBeCloseTo(2 ** (48 / 500));
        expect(factorOf(-900, 0)).toBeCloseTo(2 ** (120 / 500));
        expect(factorOf(60, 0)).toBeCloseTo(2 ** (-60 / 500));
    });

    it('pans with the middle button', () => {
        const { hook } = setup();

        const x = hook.result.current.view.x;

        let started = false;

        act(() => {
            started = hook.result.current.gestures.panStart({ button: 1, clientX: 100, clientY: 100 });
        });

        expect(started).toBe(true);

        act(() => {
            hook.result.current.gestures.panMove({ button: 1, clientX: 150, clientY: 100 });
        });

        expect(hook.result.current.view.x).not.toBe(x);
        expect(hook.result.current.gestures.panEnd({ button: 1, clientX: 150, clientY: 100 })).toBe(true);
    });

    it('a press after a pan whose release was lost belongs to the tool again', () => {
        const { hook } = setup();

        const { gestures } = hook.result.current;

        act(() => void gestures.panStart({ button: 1, clientX: 100, clientY: 100 }));

        expect(gestures.panStart({ button: 0, clientX: 200, clientY: 100 })).toBe(false);
        expect(gestures.panMove({ button: 0, clientX: 220, clientY: 100 })).toBe(false);
        expect(gestures.panEnd({ button: 0, clientX: 220, clientY: 100 })).toBe(false);
    });

    it('does not start a pan while a stroke is active', () => {
        const { hook } = setup(() => true);

        expect(hook.result.current.gestures.panStart({ button: 1, clientX: 0, clientY: 0 })).toBe(false);
    });

    it('fit() restores the fit and actual() sets zoom to dpr', () => {
        const { hook } = setup();

        act(() => hook.result.current.zoomBy(2));

        expect(hook.result.current.view.zoom).not.toBe(fitCamera(scene, backing).zoom);

        act(() => hook.result.current.actual());

        expect(hook.result.current.view.zoom).toBeCloseTo(2);

        act(() => hook.result.current.fit());

        expect(hook.result.current.view).toEqual(viewOf(fitCamera(scene, backing)));
    });
});
