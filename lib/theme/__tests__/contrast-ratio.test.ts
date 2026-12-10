import { describe, expect, it } from 'vitest';

import { contrastRatio } from '@/lib/theme/contrast-text-color';

describe('contrastRatio', () => {
    it('is about 21 for black on white', () => {
        expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0);
    });

    it('is symmetric', () => {
        expect(contrastRatio('#2f76b8', '#ffffff')).toBeCloseTo(
            contrastRatio('#ffffff', '#2f76b8'),
            10
        );
    });
});
