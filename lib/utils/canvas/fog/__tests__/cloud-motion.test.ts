// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { acquireCloudMotion } from '../cloud-motion';

import {
    type StatefulGl,
    statefulGl,
} from '@/lib/utils/canvas/__tests__/gl-state';

function stubGl(fail?: Parameters<typeof statefulGl>[1]) {
    const opened: StatefulGl[] = [];

    const getContext = vi
        .spyOn(HTMLCanvasElement.prototype, 'getContext')
        .mockImplementation(function (this: HTMLCanvasElement) {
            opened.push(statefulGl(this, fail));

            return opened[opened.length - 1].gl as never;
        });

    return { opened, getContext };
}

describe('acquireCloudMotion', () => {
    afterEach(() => vi.restoreAllMocks());

    it('draws the clouds of a palette for every user of one context', () => {
        const { opened, getContext } = stubGl();

        const first = acquireCloudMotion()!;

        const second = acquireCloudMotion()!;

        expect(opened).toHaveLength(1);
        expect(getContext.mock.calls[0]).toMatchObject([
            'webgl2',
            { alpha: false, antialias: false, preserveDrawingBuffer: true },
        ]);
        expect([first.canvas.width, first.canvas.height]).toEqual([256, 160]);

        expect(first.render(1.5)).toBe(true);
        expect(
            second.render(2, {
                shadow: [0, 51, 255],
                light: [255, 102, 0],
                flat: '',
                moon: 0.5,
            })
        ).toBe(true);
        expect(opened[0].draws).toMatchSnapshot();

        first.release();
        first.release();
        expect(first.render(3)).toBe(false);
        expect(second.render(3)).toBe(true);

        opened[0].lose();
        expect(second.render(4)).toBe(false);
        opened[0].restore();

        second.release();
        expect([...opened[0].alive]).toEqual([]);

        acquireCloudMotion()!.release();
        expect(opened).toHaveLength(2);
        expect([...opened[1].alive]).toEqual([]);
        expect(opened[1].isLost()).toBe(true);
    });

    it('draws again after the context it lost comes back while in use', () => {
        const { opened } = stubGl();

        const clouds = acquireCloudMotion()!;

        const lost = new Event('webglcontextlost', { cancelable: true });

        opened[0].lose();
        clouds.canvas.dispatchEvent(lost);

        // without this the browser never gives the context back
        expect(lost.defaultPrevented).toBe(true);
        expect(clouds.render(1)).toBe(false);

        opened[0].restore();
        clouds.canvas.dispatchEvent(new Event('webglcontextrestored'));

        expect(clouds.render(2)).toBe(true);
        expect(opened.at(-1)!.draws.at(-1)).toMatchObject({ covers: true });

        clouds.release();
    });

    it('is null without WebGL2 or with a broken shader', () => {
        for (const fail of ['compile', 'link'] as const) {
            stubGl(fail);
            expect(acquireCloudMotion()).toBeNull();
            vi.restoreAllMocks();
        }

        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
            null
        );
        expect(acquireCloudMotion()).toBeNull();
    });
});
