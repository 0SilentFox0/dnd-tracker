import { describe, expect, it } from 'vitest';

import { cameraFrame, fitFrame, lockedFrame } from '@/lib/utils/battle/camera/frame';

const look = { avail: { width: 1000, height: 600 }, content: { width: 1200, height: 600 }, pad: 16, isDM: false };

describe('fitFrame', () => {
    it('reaches the cropped part by a pan, unless the map scrolls natively', () => {
        const box = { width: 1232, height: 600 };

        expect(fitFrame(look, box, true)).toEqual({
            avail: box,
            content: look.content,
            bounds: { min: 1, max: 3 },
            inset: { width: 116, height: 0 },
            pad: 16,
        });
        expect(fitFrame(look, box, false).inset).toBeUndefined();
    });

    it('lets only the DM zoom out, and never needs more than zoom 1 for it', () => {
        expect(fitFrame({ ...look, isDM: true }, look.content, true).bounds).toEqual({ min: 968 / 1200, max: 3 });

        const small = { ...look, isDM: true, content: { width: 400, height: 300 } };

        expect(fitFrame(small, small.content, true).bounds.min).toBe(1);
    });
});

describe('cameraFrame', () => {
    it('works at the zoom that makes a cell wide enough', () => {
        const frame = cameraFrame(look, 10, 44);

        expect(frame).toMatchObject({ avail: look.avail, focusZoom: 4.4, snapPx: 44, pad: 16 });
        expect(frame.bounds.min).toBe(1);
        expect(cameraFrame(look, 60, 44).focusZoom).toBe(1);
        expect(cameraFrame({ ...look, isDM: true }, 10, 44).bounds.min).toBeLessThan(1);
    });
});

describe('lockedFrame', () => {
    it('has one zoom: the window of the player', () => {
        const frame = lockedFrame({ ...look, avail: { width: 600, height: 600 } }, 10, 20);

        expect(frame.bounds).toEqual({ min: 3, max: 3 });
        expect(frame.focusZoom).toBe(3);
    });
});
