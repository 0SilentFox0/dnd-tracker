// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CloudMotion } from '../cloud-motion';
import { startHeroFog } from '../hero-fog';
import { createWorldFogPainter, type WorldFogPainterParams } from '../world-fog-painter';

import { createTrace, digestOf, traceCanvases, tracingGl } from '@/lib/utils/canvas/__tests__/trace';
import type { RevealShape } from '@/types/world';

const canvasOf = (w: number, h: number) => {
    const canvas = document.createElement('canvas');

    canvas.width = w;
    canvas.height = h;

    return canvas;
};

describe('fog: golden calls', () => {
    let frames: ((now: number) => void)[] = [];

    let now = 1000;

    const observers: ((entries: { isIntersecting: boolean }[]) => void)[] = [];

    /** Runs the frames asked for so far, 16 ms later. */
    const frame = (n = 1) => {
        for (let i = 0; i < n; i++) {
            now += 16;

            const due = frames;

            frames = [];
            due.forEach((fn) => fn(now));
        }
    };

    beforeEach(() => {
        now = 1000;
        frames = [];
        observers.length = 0;
        vi.spyOn(performance, 'now').mockImplementation(() => now);
        vi.stubGlobal('requestAnimationFrame', (fn: (now: number) => void) => frames.push(fn));
        vi.stubGlobal('cancelAnimationFrame', () => (frames = []));
        vi.stubGlobal('devicePixelRatio', 1.5);
        vi.stubGlobal(
            'IntersectionObserver',
            class {
                constructor(fn: (typeof observers)[number]) {
                    observers.push(fn);
                }

                observe() {}

                disconnect() {
                    observers.length = 0;
                }
            }
        );
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    const hero = (opts: { live: boolean; pointer: boolean }) => {
        const trace = createTrace();

        traceCanvases(() => tracingGl(trace.write));

        const canvas = canvasOf(1, 1);

        let left = 0;

        vi.spyOn(canvas, 'getBoundingClientRect').mockImplementation(() => ({ left, top: 0, width: 900, height: 500 }) as DOMRect);

        const stop = startHeroFog(canvas, opts)!;

        return { trace, canvas, stop, scrollTo: (x: number) => (left = x) };
    };

    it('hero fog, live', () => {
        const { trace, canvas, stop, scrollTo } = hero({ live: true, pointer: true });

        const steps: Record<string, unknown> = { create: trace.cut(), size: [canvas.width, canvas.height, canvas.dataset.ready] };

        const step = (name: string, run: () => void) => {
            run();
            steps[name] = { ...trace.cut(), waiting: frames.length };
        };

        const move = (x: number, y: number) => window.dispatchEvent(new MouseEvent('pointermove', { clientX: x, clientY: y }));

        step('first frames, the torch wanders', () => frame(3));
        steps.ready = canvas.dataset.ready;
        step('the pointer moves', () => {
            move(200, 100);
            frame(3);
        });
        step('a pointer outside is ignored', () => {
            move(2000, 100);
            frame(2);
        });
        step('scrolled', () => {
            scrollTo(-100);
            window.dispatchEvent(new Event('scroll'));
            move(200, 100);
            frame(2);
        });
        step('resized', () => {
            window.dispatchEvent(new Event('resize'));
            frame(2);
        });
        step('off screen', () => {
            observers[0]([{ isIntersecting: false }]);
            frame(3);
        });
        step('on screen again', () => {
            observers[0]([{ isIntersecting: true }]);
            frame(2);
        });
        step('idle again', () => {
            now += 3000;
            frame(2);
        });
        step('stopped', () => {
            stop();
            move(300, 300);
            canvas.width = 7;
            window.dispatchEvent(new Event('resize'));
            frame(2);
        });
        expect(canvas.width).toBe(7);

        expect(steps).toMatchSnapshot();
        expect(observers).toHaveLength(0);
    });

    it('hero fog, still', () => {
        const { trace, canvas, stop } = hero({ live: false, pointer: false });

        expect({ still: trace.cut(), ready: canvas.dataset.ready, waiting: frames.length }).toMatchSnapshot();
        stop();
        expect(trace.cut().calls).toBe(0);
    });

    const shapes: RevealShape[] = [
        { t: 'p', x: 0.3, y: 0.4 },
        { t: 's', x1: 0.3, y1: 0.4, x2: 0.5, y2: 0.5 },
        { t: 'p', x: 0.6, y: 0.7 },
    ];

    const motion = (ready: boolean) => ({ render: vi.fn(() => ready), canvas: canvasOf(64, 40) }) as unknown as CloudMotion;

    for (const [name, patch] of [
        ['whole map, no clouds', { cropped: false, masks: null }],
        ['cropped, still', { still: true }],
        ['cropped, drifting texture', {}],
        ['cropped, living clouds', { motion: motion(true) }],
        ['cropped, clouds not ready', { motion: motion(false) }],
        ['cropped, living clouds, still', { motion: motion(true), still: true }],
        ['cropped, no masks', { masks: null }],
        ['cropped, nothing fades', { reveal: null }],
    ] as [string, Partial<WorldFogPainterParams>][]) {
        it(`world fog: ${name}`, () => {
            traceCanvases();

            const canvas = canvasOf(300, 200);

            let view = { zoom: 1.5, offset: { x: -20, y: -10 } };

            const done: unknown[] = [];

            const painter = createWorldFogPainter({
                ctx: canvas.getContext('2d')!,
                shapes,
                radius: 0.08,
                box: { width: 400, height: 260 },
                crop: { x: 5, y: 7 },
                cropped: true,
                paint: { width: 300, height: 200 },
                pixels: { w: 300, h: 200, sx: 1, sy: 1 },
                still: false,
                fill: '#123',
                getView: () => view,
                motion: null,
                masks: { core: canvasOf(1, 1), feathered: canvasOf(1, 1) },
                reveal: { first: 2, start: 1000 },
                onRevealDone: (r) => done.push(r),
                start: 1000,
                ...patch,
            });

            const steps: unknown[] = [['created', painter.animate, digestOf(canvas)]];

            for (const [at, next] of [
                [1100, view],
                [1200, { zoom: 1.5, offset: { x: -26, y: -10 } }],
                [1300, { zoom: 2, offset: { x: -200, y: -90 } }],
                [1400, view],
                [1500, view],
            ] as const) {
                view = next;
                steps.push([at, painter.paint(at), digestOf(canvas), done.length]);
            }

            expect(steps).toMatchSnapshot();
        });
    }
});
