import { describe, expect, it } from 'vitest';

import { cellsOfPx } from '../stage-math';

describe('cellsOfPx', () => {
    it('rounds to whole cells', () => {
        expect(cellsOfPx(320, 59.25)).toBe(5);
    });

    it('never gives less than one cell', () => {
        expect(cellsOfPx(0, 59.25)).toBe(1);
    });
});
