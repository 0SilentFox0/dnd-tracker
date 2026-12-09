import { describe, expect, it } from 'vitest';

import { unitsSlOf } from '../units-sl';

describe('unitsSlOf', () => {
    it('takes the unit die on a success when it is better', () => {
        expect(unitsSlOf(1, 37, true)).toBe(7);
        expect(unitsSlOf(5, 31, true)).toBe(5);
    });

    it('leaves a failed test alone', () => {
        expect(unitsSlOf(-2, 79, false)).toBe(-2);
    });
});
