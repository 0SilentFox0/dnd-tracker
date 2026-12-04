import { describe, expect, it } from 'vitest';

import { clockParts } from '../game-clock-format';

describe('clockParts', () => {
    it('0 is day 1, 00:00', () => {
        expect(clockParts(0)).toEqual({ day: 1, hh: '00', mm: '00' });
    });

    it('1500 is day 2, 01:00', () => {
        expect(clockParts(1500)).toEqual({ day: 2, hh: '01', mm: '00' });
    });

    it('pads minutes and clamps negatives', () => {
        expect(clockParts(65)).toEqual({ day: 1, hh: '01', mm: '05' });
        expect(clockParts(-5)).toEqual({ day: 1, hh: '00', mm: '00' });
    });
});
