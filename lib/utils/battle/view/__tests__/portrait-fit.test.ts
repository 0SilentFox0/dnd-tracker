import { describe, expect, it } from 'vitest';

import { portraitFit } from '@/lib/utils/battle/view';

const row = { compact: false, vertical: false };

describe('portraitFit', () => {
    it('gives the asked size where there is room', () => {
        expect(portraitFit(row, 1.5, 200)).toBe(1.5);
        expect(portraitFit(row, 0.8, 40)).toBe(0.8);
    });

    it('holds a bigger portrait and its name to a low track', () => {
        const factor = portraitFit(row, 1.5, 84);

        expect(48 * factor + 26).toBeLessThanOrEqual(84.5);
        expect(factor).toBeGreaterThan(1);
    });

    it('never goes under the own size for lack of room', () => {
        expect(portraitFit(row, 1.5, 40)).toBe(1);
    });
});
