import { describe, expect, it } from 'vitest';

import { openShareOf } from '../drawn-share';

const box = { w: 100, h: 100 };

const rect = (x: number, y: number, w: number, h: number) => ({ x, y, w, h });

describe('openShareOf', () => {
    it('is the whole screen with nothing drawn', () => {
        expect(openShareOf([], box)).toBe(100);
    });

    it('counts an overlap once', () => {
        expect(
            openShareOf([rect(0, 0, 50, 50), rect(25, 25, 50, 50)], box)
        ).toBe(56);
    });

    it('adds separate rectangles of one strip', () => {
        expect(
            openShareOf([rect(0, 0, 100, 10), rect(0, 90, 100, 10)], box)
        ).toBe(80);
    });

    it('cuts off what sticks out of the screen and skips empty boxes', () => {
        expect(
            openShareOf([rect(-50, -50, 100, 100), rect(10, 10, 0, 40)], box)
        ).toBe(75);
    });
});
