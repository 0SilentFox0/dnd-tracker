import { describe, expect, it } from 'vitest';

import { d20XpFor } from '@/systems/d20/rules/progression/xp';

describe('d20XpFor', () => {
    it('5e thresholds', () => {
        expect(d20XpFor(1)).toBe(0);
        expect(d20XpFor(2)).toBe(300);
        expect(d20XpFor(5)).toBe(6500);
        expect(d20XpFor(20)).toBe(355000);
        expect(d20XpFor(21)).toBeNull();
    });
});
