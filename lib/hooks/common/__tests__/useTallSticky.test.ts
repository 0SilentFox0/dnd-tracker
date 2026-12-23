import { describe, expect, it } from 'vitest';

import { nextStickyShift } from '../useTallSticky';

describe('nextStickyShift', () => {
    it('never moves a column that fits', () => {
        expect(nextStickyShift(0, 300, -50)).toBe(0);
    });

    it('slides down to the bottom edge and back to the top', () => {
        expect(nextStickyShift(0, 120, 400)).toBe(120);
        expect(nextStickyShift(120, 900, 400)).toBe(400);
        expect(nextStickyShift(400, -150, 400)).toBe(250);
        expect(nextStickyShift(250, -900, 400)).toBe(0);
    });

    it('follows a column that got shorter', () => {
        expect(nextStickyShift(400, 0, 100)).toBe(100);
    });
});
