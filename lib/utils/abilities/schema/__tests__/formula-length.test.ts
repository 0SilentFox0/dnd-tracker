import { describe, expect, it } from 'vitest';

import { FormulaSchema } from '../common';

import {
    MAX_FORMULA_LENGTH,
    tryEvaluateFormula,
} from '@/lib/utils/battle/common/formula-evaluator';

describe('FormulaSchema', () => {
    it('saves only what the parser computes', () => {
        const longest = '1'.padEnd(MAX_FORMULA_LENGTH, ' ');

        expect(tryEvaluateFormula(longest, {})).toBe(1);
        expect(FormulaSchema.safeParse({ formula: longest }).success).toBe(
            true
        );
        expect(
            FormulaSchema.safeParse({ formula: `${longest} ` }).success
        ).toBe(false);
    });
});
