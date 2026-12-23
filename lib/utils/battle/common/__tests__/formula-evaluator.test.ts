import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from 'vitest';

import {
    evaluateFormula,
    MAX_FORMULA_LENGTH,
    tryEvaluateFormula,
} from '@/lib/utils/battle/common/formula-evaluator';
import { expandDice } from '@/lib/utils/common/dice';

let warn: MockInstance<typeof console.warn>;

let error: MockInstance<typeof console.error>;

beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    error = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
    warn.mockRestore();
    error.mockRestore();
});

describe('FormulaEvaluator', () => {
    it('evaluates basic arithmetic', () => {
        expect(evaluateFormula('1 + 2', {})).toBe(3);
        expect(evaluateFormula('10 - 4', {})).toBe(6);
        expect(evaluateFormula('3 * 5', {})).toBe(15);
        expect(evaluateFormula('20 / 4', {})).toBe(5);
        expect(evaluateFormula('(2 + 3) * 4', {})).toBe(20);
    });

    it('evaluates formulas with context variables', () => {
        const context = {
            hero_level: 5,
            strength: 10,
        };

        expect(evaluateFormula('hero_level * 2', context)).toBe(10);
        expect(evaluateFormula('strength + 5', context)).toBe(15);
        expect(evaluateFormula('hero_level', { hero: 1, hero_level: 5 })).toBe(
            5
        );
    });

    it('evaluates formulas with functions', () => {
        expect(evaluateFormula('floor(3.7)', {})).toBe(3);
        expect(evaluateFormula('ceil(3.1)', {})).toBe(4);
        expect(evaluateFormula('max(10, 20)', {})).toBe(20);
        expect(evaluateFormula('min(5, 1)', {})).toBe(1);
        expect(evaluateFormula('floor(15 / 2)', {})).toBe(7);
    });

    it('handles complex formulas', () => {
        const context = {
            lost_hp_percent: 45,
        };

        // 3 * floor(45 / 10) = 3 * 4 = 12
        expect(
            evaluateFormula('3 * floor(lost_hp_percent / 10)', context)
        ).toBe(12);
    });

    it('returns 0 for unsafe input', () => {
        expect(evaluateFormula("console.log('powned')", {})).toBe(0);
        expect(evaluateFormula('alert(1)', {})).toBe(0);
        expect(evaluateFormula('function() { return 1; }()', {})).toBe(0);
    });

    it('returns 0 for invalid formulas', () => {
        expect(evaluateFormula('3 * ', {})).toBe(0);
        expect(evaluateFormula('invalid_var * 2', {})).toBe(0);
    });
});

describe('negative variables', () => {
    it('substitutes negatives in parentheses', () => {
        expect(evaluateFormula('10-dex_mod', { dex_mod: -1 })).toBe(11);
        expect(evaluateFormula('2*dex_mod', { dex_mod: -2 })).toBe(-4);
    });
});

describe('stored formulas', () => {
    const context = {
        hero_level: 7,
        class_level: 5,
        lost_hp_percent: 45,
        cells_moved: 3,
        allies_on_field: 2,
        warcry_power: 2,
        con_mod: 3,
        cha_mod: -1,
        wis_mod: 4,
        dex_mod: 2,
        prof: 3,
        morale: -2,
        spell_mod: 4,
        wpb: 4,
        fb: 3,
        ib: 4,
        sl: 5,
        slotLevel: 7,
        spellAttack: 9,
        casterMaxHp: 52,
    };

    it.each([
        ['0 - 2 - warcry_power', -4],
        ['1 + floor(warcry_power / 3)', 1],
        ['100 + lost_hp_percent', 145],
        ['100 - 10 * warcry_power', 80],
        ['3 * floor(lost_hp_percent / 10)', 12],
        ['5*morale', -10],
        ['allies_on_field * (1 + warcry_power)', 6],
        ['ceil(class_level / 2)', 3],
        ['cells_moved * 2', 6],
        ['cha_mod', -1],
        ['dex_mod + class_level', 7],
        ['hero_level + max(wis_mod, cha_mod)', 11],
        ['max(1, cha_mod)', 1],
        ['min(1, floor(class_level / 5)) * max(1, cha_mod)', 1],
        ['min(1, max(0, hero_level - 3)) * 2', 2],
        ['(wpb+sl)*(1+floor(sl/2))', 27],
        ['1+sl+floor(sl/2)', 8],
        ['10-ib', 6],
        ['fb*600', 1800],
        ['floor(2.5*(slotLevel-5))', 5],
        ['50+10*(slotLevel-5)', 70],
        ['spellAttack - prof + floor(3.5*(slotLevel-5))', 13],
        ['casterMaxHp', 52],
        ['4d12 + spell_mod', 30],
        ['floor(5d6/2)', 8],
        ['1d10-fb', 2.5],
    ])('%s = %d', (formula, expected) => {
        expect(tryEvaluateFormula(expandDice(formula, 'average'), context)).toBe(
            expected
        );
    });
});

describe('rejected formulas', () => {
    it.each([
        ['an unknown variable', 'foo * 2', {}],
        ['a spelled-out Math call', 'Math.floor(3)', {}],
        ['a space before the parenthesis', 'floor (3)', {}],
        ['an exponent', '1e3', {}],
        ['a comparison', '1 < 2', {}],
        ['a ternary', '1 ? 2 : 3', {}],
        ['an inherited name', 'constructor', {}],
        ['a division by zero', '5 / zero', { zero: 0 }],
        ['a NaN variable', 'x + 1', { x: NaN }],
        ['an infinite variable', 'x', { x: Infinity }],
        ['a variable printed with an exponent', 'x', { x: 1e-7 }],
    ])('warns about %s', (_, formula, context: Record<string, number>) => {
        expect(tryEvaluateFormula(formula, context)).toBeNull();
        expect(warn).toHaveBeenCalledOnce();
        expect(error).not.toHaveBeenCalled();
    });

    it.each([
        ['a syntax error', '3 * ', {}],
        ['a missing value of any variable', '1 + 1', { x: undefined }],
    ])('logs %s as an error', (_, formula, context) => {
        expect(
            tryEvaluateFormula(formula, context as Record<string, number>)
        ).toBeNull();
        expect(error).toHaveBeenCalledOnce();
        expect(warn).not.toHaveBeenCalled();
    });

    it('bounds the length', () => {
        const longest = `${'1+'.repeat(MAX_FORMULA_LENGTH / 2 - 1)}10`;

        expect(longest).toHaveLength(MAX_FORMULA_LENGTH);
        expect(tryEvaluateFormula(longest, {})).toBe(
            MAX_FORMULA_LENGTH / 2 + 9
        );
        expect(tryEvaluateFormula(`${longest} `, {})).toBeNull();
        expect(warn).toHaveBeenCalledOnce();
    });
});

it('works where the page policy forbids code from strings', () => {
    vi.stubGlobal('Function', () => {
        throw new EvalError('blocked by CSP');
    });

    expect(evaluateFormula('floor(x / 2) + 1', { x: 5 })).toBe(3);

    vi.unstubAllGlobals();
});
