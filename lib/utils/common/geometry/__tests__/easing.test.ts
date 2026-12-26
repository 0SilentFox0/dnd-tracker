import { describe, expect, it } from 'vitest';

import { smoothstep, smoothUnit } from '../easing';

describe('smoothstep', () => {
    it('is flat outside the edges and 0.5 in the middle', () => {
        expect([-1, 2, 3, 4, 9].map((v) => smoothstep(2, 4, v))).toEqual([0, 0, 0.5, 1, 1]);
    });

    it('falls when the edges are swapped', () => {
        expect([1, 2, 2.5, 4, 5].map((v) => smoothstep(4, 2, v))).toEqual([1, 1, smoothUnit(0.75), 0, 0]);
    });
});
