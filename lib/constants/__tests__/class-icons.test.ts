import { Cog, GraduationCap, Leaf, WandSparkles } from 'lucide-react';
import { describe, expect, it } from 'vitest';

import { classIcon } from '../class-icons';

describe('classIcon', () => {
    it('maps known English names', () => {
        expect(classIcon('Wizard')).toBe(WandSparkles);
        expect(classIcon('Artificer')).toBe(Cog);
    });

    it('maps known Ukrainian names and synonyms', () => {
        expect(classIcon('Друїд')).toBe(Leaf);
        expect(classIcon('Маг')).toBe(WandSparkles);
        expect(classIcon('Чарівник')).toBe(WandSparkles);
    });

    it('is case-insensitive and trims', () => {
        expect(classIcon('  dRuId ')).toBe(Leaf);
    });

    it('falls back to the graduation cap', () => {
        expect(classIcon('Unknown')).toBe(GraduationCap);
    });
});
