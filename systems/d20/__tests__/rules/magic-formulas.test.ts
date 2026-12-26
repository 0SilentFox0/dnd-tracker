import { describe, expect, it } from 'vitest';

import {
    getSpellAttackBonus,
    getSpellSaveDC,
} from '@/systems/d20/rules/magic/formulas';

describe('getSpellSaveDC', () => {
    it('8 + proficiency + ability modifier', () => {
        expect(getSpellSaveDC(2, 3)).toBe(13);
    });
});

describe('getSpellAttackBonus', () => {
    it('proficiency + ability modifier', () => {
        expect(getSpellAttackBonus(2, 3)).toBe(5);
    });
});
