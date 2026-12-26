import { describe, expect, it } from 'vitest';

import { addExperience, xpShare } from '@/lib/constants/characters/experience';

describe('experience', () => {
    it('xpShare splits evenly, rounding toward zero', () => {
        expect(xpShare(1000, 3, true)).toBe(333);
        expect(xpShare(-100, 3, true)).toBe(-33);
        expect(xpShare(1000, 3, false)).toBe(1000);
    });

    it('addExperience never goes below 0', () => {
        expect(addExperience(50, -100)).toBe(0);
        expect(addExperience(50, 25)).toBe(75);
    });
});
