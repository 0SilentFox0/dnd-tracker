import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createHalves, halveBitmaps } from '@/lib/utils/canvas/terrain/settlement/painted/halves';

class Bitmap {
    constructor(
        readonly width: number,
        readonly height: number
    ) {}
}

const drawn = vi.fn();

class Canvas extends Bitmap {
    getContext = () => ({ drawImage: (from: Bitmap, ...at: number[]) => drawn(from.width, ...at) });
}

/** Two px per unit, turned by 90 degrees. */
const c = { getTransform: () => ({ a: 0, b: 2 }) as DOMMatrix };

const bitmap = (w: number, h: number) => new Bitmap(w, h) as unknown as ImageBitmap;

describe('createHalves', () => {
    beforeEach(() => {
        drawn.mockClear();
        vi.stubGlobal('ImageBitmap', Bitmap);
        vi.stubGlobal('OffscreenCanvas', Canvas);
        halveBitmaps(true);
    });

    afterEach(() => {
        halveBitmaps(false);
        vi.unstubAllGlobals();
    });

    it('hands over the smallest half that is not smaller than what is drawn, made once', () => {
        const halved = createHalves();

        const tree = bitmap(256, 245);

        expect(halved(tree, 150, c)).toBe(tree);
        expect(halved(tree, 64.5, c)).toBe(tree);

        const small = halved(tree, 20, c);

        expect(small).toMatchObject({ width: 64, height: 61 });
        expect(halved(tree, 32, c)).toBe(small);
        expect(halved(tree, 64, c)).toMatchObject({ width: 128, height: 122 });
        expect(drawn.mock.calls).toEqual([
            [256, 0, 0, 128, 122],
            [128, 0, 0, 64, 61],
        ]);
    });

    it('leaves a thin picture at least one px, however small it is drawn', () => {
        expect(createHalves()(bitmap(64, 2), 0, c)).toMatchObject({ width: 1, height: 1 });
    });

    it('leaves alone what is no bitmap, and every bitmap where the browser draws both alike', () => {
        const element = { width: 256, height: 256 } as unknown as HTMLImageElement;

        const tree = bitmap(256, 245);

        const halved = createHalves();

        expect(halved(element, 20, c)).toBe(element);
        halveBitmaps(false);
        expect(halved(tree, 20, c)).toBe(tree);
        expect(drawn).not.toHaveBeenCalled();
    });
});
