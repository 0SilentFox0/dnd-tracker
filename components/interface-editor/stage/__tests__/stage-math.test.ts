import { describe, expect, it } from 'vitest';

import { cellsOfPx, grownBy } from '../stage-math';

describe('cellsOfPx', () => {
    it('rounds to whole cells', () => {
        expect(cellsOfPx(320, 59.25)).toBe(5);
    });

    it('never gives less than one cell', () => {
        expect(cellsOfPx(0, 59.25)).toBe(1);
    });
});

describe('grownBy', () => {
    it('grows towards the side of the handle', () => {
        expect(grownBy(100, 50, 0, 1)).toBe(2);
        expect(grownBy(-100, 50, 1, -1)).toBe(2);
    });

    it('grows a centred block both ways', () => {
        expect(grownBy(-50, 50, 0.5, -1)).toBe(2);
    });
});
