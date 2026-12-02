import { describe, expect, it } from 'vitest';

import { evaluateFormula } from '@/lib/utils/battle/common/formula-evaluator';
import { expandDice, formulaHasDice } from '@/lib/utils/common/dice';

describe('expandDice', () => {
    it('substitutes the average or the max in parentheses', () => {
        expect(expandDice('1d4+wpb', 'average')).toBe('(2.5)+wpb');
        expect(expandDice('1d4+wpb', 'max')).toBe('(4)+wpb');
    });

    it('rolls through the given rng', () => {
        expect(expandDice('1d4+wpb', () => 0.5)).toBe('(3)+wpb');
    });

    it('leaves non-dice tokens untouched', () => {
        expect(expandDice('floor(prof/2)', 'average')).toBe('floor(prof/2)');
        expect(expandDice('dex*2', 'average')).toBe('dex*2');
        expect(expandDice('x2d6', 'average')).toBe('x2d6');
    });

    it('keeps precedence when evaluated', () => {
        expect(evaluateFormula(expandDice('2d6*2', 'average'), {})).toBe(14);
    });

    it('detects dice', () => {
        expect(formulaHasDice('1d4+2')).toBe(true);
        expect(formulaHasDice('wis_mod')).toBe(false);
    });
});
