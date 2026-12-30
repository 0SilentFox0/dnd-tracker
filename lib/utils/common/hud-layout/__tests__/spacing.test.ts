import { describe, expect, it } from 'vitest';

import { fitSpacing } from '@/lib/utils/common/hud-layout';

const box = { x: 10, y: 20, w: 300, h: 200 };

const floor = { w: 100, h: 50 };

describe('fitSpacing', () => {
    it('shrinks the block by its margin on every side', () => {
        expect(fitSpacing(box, floor, { m: 20 })).toEqual({
            px: { x: 30, y: 40, w: 260, h: 160 },
            pad: 0,
        });
    });

    it('takes one side alone', () => {
        expect(fitSpacing(box, floor, { m: [0, 40, 0, 0] }).px).toEqual({
            x: 10,
            y: 20,
            w: 260,
            h: 200,
        });
    });

    it('squeezes spacing in proportion, keeping the floor', () => {
        const tight = { x: 0, y: 0, w: 100, h: 100 };

        expect(
            fitSpacing(tight, { w: 80, h: 80 }, { m: 20 }).px
        ).toEqual({ x: 10, y: 10, w: 80, h: 80 });

        const padded = fitSpacing(tight, { w: 80, h: 80 }, { m: 10, p: 10 });

        expect(padded.pad).toBe(5);
        expect(padded.px.w - 2 * padded.pad).toBe(80);
    });

    it('leaves the rect alone without the fields', () => {
        expect(fitSpacing(box, floor, {})).toEqual({ px: box, pad: 0 });
    });
});
