import { describe, expect, it } from 'vitest';

import { explodeRolls } from '../dice';

const faces =
    (...values: number[]) =>
    () => {
        const queue = [...values];

        return () => ((queue.shift() ?? 1) - 1) / 8 + 0.001;
    };

describe('explodeRolls', () => {
    it('chains explosions: every max face adds one die until the cap', () => {
        expect(explodeRolls([8, 3], 8, 3, faces(8, 8, 2)())).toEqual([8, 8, 2]);
    });

    it('stops at the cap', () => {
        expect(explodeRolls([8, 3], 8, 1, faces(8, 8, 2)())).toEqual([8]);
    });

    it('adds nothing without max faces', () => {
        expect(explodeRolls([3, 4], 8, 3, faces(8)())).toEqual([]);
    });

    it('adds nothing when the cap is zero', () => {
        expect(explodeRolls([8], 8, 0, faces(8)())).toEqual([]);
    });

    it('one extra die per max face among the original rolls', () => {
        expect(explodeRolls([8, 8], 8, 5, faces(1, 2)())).toEqual([1, 2]);
    });
});
