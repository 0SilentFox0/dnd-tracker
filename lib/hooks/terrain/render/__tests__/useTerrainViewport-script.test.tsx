// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useTerrainViewport } from '../useTerrainViewport';

const round = (v: number) => Math.round(v * 1e6) / 1e6;

describe('useTerrainViewport: the whole life of the view', () => {
    let box = { left: 10, top: 20, width: 1000, height: 500 };

    let resized: (() => void)[] = [];

    let watched: { query: string; fire: (() => void) | null }[] = [];

    let canvas: HTMLCanvasElement;

    beforeEach(() => {
        box = { left: 10, top: 20, width: 1000, height: 500 };
        resized = [];
        watched = [];
        vi.stubGlobal('devicePixelRatio', 2);
        vi.stubGlobal(
            'ResizeObserver',
            class {
                constructor(private readonly fn: () => void) {
                    resized.push(fn);
                }

                observe() {}

                disconnect() {
                    resized = resized.filter((fn) => fn !== this.fn);
                }
            }
        );
        vi.stubGlobal('matchMedia', (query: string) => {
            const entry = { query, fire: null as (() => void) | null };

            watched.push(entry);

            return {
                addEventListener: (_: string, fn: () => void) => (entry.fire = fn),
                removeEventListener: () => (entry.fire = null),
            };
        });
        canvas = document.createElement('canvas');
        vi.spyOn(canvas, 'getBoundingClientRect').mockImplementation(() => box as DOMRect);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('keeps the script of views', () => {
        let stroke = false;

        const views: unknown[] = [];

        const { result, rerender, unmount } = renderHook(
            ({ scene }) =>
                useTerrainViewport({
                    canvasRef: { current: canvas },
                    scene,
                    onChange: (v) => views.push([round(v.x), round(v.y), round(v.zoom)]),
                    strokeActive: () => stroke,
                }),
            { initialProps: { scene: { w: 800, h: 600 } } }
        );

        const steps: Record<string, unknown> = {};

        const step = (name: string, run: () => unknown) => {
            let returned: unknown;

            act(() => {
                returned = run();
            });

            const v = result.current;

            const point = v.toScenePoint({ clientX: 300, clientY: 200, altKey: true });

            steps[name] = {
                views: views.splice(0),
                returned: returned ?? null,
                backing: [canvas.width, canvas.height],
                css: round(v.cssScale),
                space: v.spaceHeld,
                point: [round(point.x), round(point.y), point.alt],
            };
        };

        const { refresh } = result.current;

        const wheel = (deltaY: number, x = 400, y = 220) => {
            const e = Object.assign(new Event('wheel', { cancelable: true }), { deltaY, deltaMode: 0, clientX: x, clientY: y });

            canvas.dispatchEvent(e);

            return e.defaultPrevented;
        };

        const at = (button: number, x: number, y: number) => ({ button, clientX: x, clientY: y });

        const key = (type: string, code: string, target: EventTarget = window) => {
            const e = new KeyboardEvent(type, { code, bubbles: true, cancelable: true });

            target.dispatchEvent(e);

            return e.defaultPrevented;
        };

        step('opened', () => undefined);
        step('resized before any zoom', () => {
            box = { ...box, width: 900, height: 700 };
            resized.forEach((fn) => fn());
        });
        step('wheel in', () => wheel(-120));
        step('wheel out', () => wheel(60, 700, 600));
        step('wheel to the limit', () => {
            for (let i = 0; i < 12; i++) wheel(-100);
        });
        step('resized after a zoom keeps the centre', () => {
            box = { ...box, width: 600, height: 400 };
            resized.forEach((fn) => fn());
        });
        step('left button does not pan', () => result.current.gestures.panStart(at(0, 50, 50)));
        step('move without a pan', () => result.current.gestures.panMove(at(0, 60, 50)));
        step('space held', () => key('keydown', 'Space'));
        step('pan with space', () => [
            result.current.gestures.panStart(at(0, 50, 50)),
            result.current.gestures.panMove(at(0, 90, 20)),
            result.current.gestures.panMove(at(0, 95, 25)),
            result.current.gestures.panEnd(at(0, 95, 25)),
            result.current.gestures.panEnd(at(0, 95, 25)),
        ]);
        step('space released', () => key('keyup', 'Space'));
        step('space while typing', () => {
            const input = document.body.appendChild(document.createElement('input'));

            const swallowed = key('keydown', 'Space', input);

            input.remove();

            return swallowed;
        });
        step('during a stroke', () => {
            stroke = true;

            const out = [key('keydown', 'Space'), result.current.gestures.panStart(at(1, 5, 5))];

            stroke = false;

            return out;
        });
        step('dragged far away', () => {
            result.current.gestures.panStart(at(1, 0, 0));
            result.current.gestures.panMove(at(1, 90000, 90000));
            result.current.gestures.panEnd(at(1, 0, 0));
        });
        step('zoom button', () => result.current.zoomBy(0.5));
        step('actual size', () => result.current.actual());
        step('fit', () => result.current.fit());
        step('another density', () => {
            vi.stubGlobal('devicePixelRatio', 3);
            watched[watched.length - 1].fire?.();

            return watched.map((w) => w.query);
        });
        step('a huge screen is capped', () => {
            box = { ...box, width: 4000, height: 2000 };
            result.current.refresh();
        });
        step('a canvas without a box', () => {
            box = { left: 0, top: 0, width: 0, height: 0 };
            result.current.refresh();
            result.current.zoomBy(2);
        });
        step('another scene fits again', () => rerender({ scene: { w: 300, h: 900 } }));

        expect(result.current.refresh).toBe(refresh);
        unmount();
        steps.unmounted = [resized.length, watched[watched.length - 1].fire, wheel(-50), key('keydown', 'Space')];

        expect(steps).toMatchSnapshot();
    });
});
