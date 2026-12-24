// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createAnimatedFloorRenderer } from '../art/animated-floor-renderer';
import { createHazardRenderer } from '../hazard-fx/renderer';

import { type StatefulGl, statefulGl } from '@/lib/utils/canvas/__tests__/gl-state';

const imageOf = (w: number, h: number) => {
    const canvas = document.createElement('canvas');

    canvas.width = w;
    canvas.height = h;

    return canvas;
};

function open(fail?: Parameters<typeof statefulGl>[1]) {
    const canvas = imageOf(64, 48);

    const state = statefulGl(canvas, fail);

    const getContext = vi.spyOn(canvas, 'getContext').mockReturnValue(state.gl as never);

    return { canvas, state, getContext };
}

const seen = ({ draws }: StatefulGl) => draws.splice(0);

const renderers = [
    ['animated floor', createAnimatedFloorRenderer],
    ['hazards', createHazardRenderer],
] as const;

describe('battle WebGL renderers: what every draw sees', () => {
    afterEach(() => vi.restoreAllMocks());

    it('animated floor', () => {
        const { canvas, state, getContext } = open();

        const renderer = createAnimatedFloorRenderer(canvas)!;

        expect(getContext.mock.calls[0]).toMatchObject(['webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }]);

        renderer.frame(1, [4, 3]);
        expect(seen(state)).toEqual([]);

        renderer.resize(128, 96);
        renderer.setLayers([
            { mask: imageOf(1, 2), texture: imageOf(3, 4), emission: imageOf(5, 6), speed: 0.03, pulse: 0.1 },
            { mask: imageOf(7, 8), texture: imageOf(9, 10), speed: 0.2, pulse: 0 },
        ]);
        renderer.frame(6, [4, 3]);
        expect(seen(state)).toMatchSnapshot('two layers');

        renderer.setLayers([{ mask: imageOf(11, 12), texture: imageOf(13, 14), speed: 1, pulse: 2 }]);
        renderer.resize(130, 96);
        renderer.frame(7.5, [5, 2]);
        expect(seen(state)).toMatchSnapshot('one new layer');
        expect([...state.alive].filter(({ kind }) => kind === 'texture')).toHaveLength(2);
    });

    it('hazards', () => {
        const { canvas, state, getContext } = open();

        const renderer = createHazardRenderer(canvas)!;

        expect(getContext.mock.calls[0]).toMatchObject(['webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }]);

        renderer.resize(200, 100);
        renderer.setMasks([imageOf(1, 1), imageOf(2, 2), imageOf(3, 3)], [
            [0.1, 0.2, 0.3],
            [0.4, 0.5, 0.6],
        ]);
        renderer.frame(8, { dm: true, grid: [4, 3] });
        renderer.frame(9.5, { dm: false, grid: [4, 3] });
        expect(seen(state)).toMatchSnapshot('two frames');

        renderer.setMasks([imageOf(4, 4), imageOf(5, 5), imageOf(6, 6)], []);
        renderer.frame(10, { dm: false, grid: [2, 2] });
        expect(seen(state)).toMatchSnapshot('new masks without own colours');
    });

    it.each(renderers)('%s: gives everything back', (_name, create) => {
        const { canvas, state } = open();

        const renderer = create(canvas)!;

        renderer.dispose();

        expect([...state.alive]).toEqual([]);
        expect(state.isLost()).toBe(true);
    });

    it.each(renderers)('%s: null without WebGL2 or with a broken shader, and no context is kept', (_name, create) => {
        const none = imageOf(4, 4);

        vi.spyOn(none, 'getContext').mockReturnValue(null);
        expect(create(none)).toBeNull();

        for (const fail of ['compile', 'link'] as const) {
            const { canvas, state } = open(fail);

            expect(create(canvas)).toBeNull();
            expect(state.isLost()).toBe(true);
        }

        const { canvas, state } = open();

        state.lose();
        expect(create(canvas)).toBeNull();
    });
});
