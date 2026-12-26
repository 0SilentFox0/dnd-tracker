// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { type StatefulGl, statefulGl } from '@/lib/utils/canvas/__tests__/gl-state';
import { createSettlementAnimRenderer } from '@/lib/utils/canvas/terrain/settlement/water/anim-renderer';
import { createWorldAnimRenderer } from '@/lib/utils/canvas/terrain/world/anim-renderer';

const imageOf = (w: number, h: number) => {
    const canvas = document.createElement('canvas');

    canvas.width = w;
    canvas.height = h;

    return canvas;
};

const rgba = (sections: number) => Uint8ClampedArray.from({ length: 4 * 3 * 4 * sections }, (_, i) => (i * 37 + 11) & 255);

const worldMask = { rgba: rgba(4), w: 4, h: 3, style: 'ink' as const, worldScale: 2, fx2: true, calm: true, weather: true, painted: true };

const plainMask = { rgba: rgba(1), w: 4, h: 3, style: 'color' as const };

const settlementMask = { rgba: rgba(1), w: 4, h: 3, style: 'ink' as const, su: { w: 1400, h: 1050 } };

function open(fail?: Parameters<typeof statefulGl>[1]) {
    const canvas = imageOf(64, 48);

    const state = statefulGl(canvas, fail);

    const getContext = vi.spyOn(canvas, 'getContext').mockReturnValue(state.gl as never);

    return { canvas, state, getContext };
}

const seen = ({ draws }: StatefulGl) => draws.splice(0);

const renderers = [
    ['world', (canvas: HTMLCanvasElement) => createWorldAnimRenderer(canvas, worldMask)],
    ['settlement', (canvas: HTMLCanvasElement) => createSettlementAnimRenderer(canvas, settlementMask)],
] as const;

describe('terrain animation renderers', () => {
    afterEach(() => vi.restoreAllMocks());

    it('world: what every draw sees', () => {
        for (const mask of [worldMask, plainMask]) {
            const { canvas, state, getContext } = open();

            const renderer = createWorldAnimRenderer(canvas, mask)!;

            expect(getContext.mock.calls[0]).toMatchObject(['webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }]);

            renderer.frame(1);
            renderer.resize(128, 96);
            renderer.frame(2.5);
            renderer.resize(0, 0);
            renderer.frame(3);
            expect(seen(state)).toMatchSnapshot();
        }
    });

    it('settlement: what every draw sees', () => {
        const { canvas, state } = open();

        const renderer = createSettlementAnimRenderer(canvas, settlementMask)!;

        renderer.frame(1);
        renderer.resize(128, 96);
        renderer.setSea(imageOf(5, 6));
        renderer.frame(2.5);
        expect(seen(state)).toMatchSnapshot();
    });

    it.each(renderers)('%s: null without WebGL2 or with a broken shader', (_name, create) => {
        const none = imageOf(4, 4);

        vi.spyOn(none, 'getContext').mockReturnValue(null);
        expect(create(none)).toBeNull();

        vi.spyOn(console, 'error').mockImplementation(() => undefined);

        for (const fail of ['compile', 'link'] as const) expect(create(open(fail).canvas)).toBeNull();
    });

    it('world: disposing releases the context', () => {
        const { canvas, state } = open();

        createWorldAnimRenderer(canvas, worldMask)!.dispose();

        expect(state.isLost()).toBe(true);
    });

    it('settlement: the next renderer of the same canvas draws after a disposal', () => {
        const { canvas, state } = open();

        createSettlementAnimRenderer(canvas, settlementMask)!.dispose();
        expect(state.isLost()).toBe(false);
        expect([...state.alive].filter(({ kind }) => kind !== 'shader')).toEqual([]);

        createSettlementAnimRenderer(canvas, settlementMask)!.frame(1);
        expect(state.draws).toHaveLength(1);
    });
});
