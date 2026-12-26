// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { CloudMotion } from '../cloud-motion';
import { createWorldFogPainter, type WorldFogPainterParams } from '../world-fog-painter';

import { digestOf, traceCanvases } from '@/lib/utils/canvas/__tests__/trace';
import type { RevealShape } from '@/types/campaign/world';

const canvasOf = (w: number, h: number) => {
    const canvas = document.createElement('canvas');

    canvas.width = w;
    canvas.height = h;

    return canvas;
};

describe('fog: golden calls', () => {
    afterEach(() => vi.restoreAllMocks());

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
