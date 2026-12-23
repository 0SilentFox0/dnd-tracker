import { evaluateArithmetic } from '@/lib/utils/common/arithmetic';

export const MAX_FORMULA_LENGTH = 1000;

const FUNCTION_CALLS = /(?:floor|ceil|round|abs|max|min)\(/g;

const SAFE_FORMULA =
    /^(?:Math\.(?:floor|ceil|round|abs|max|min)|[\d.+\-*/%()\s,])+$/;

function substitute(formula: string, context: Record<string, number>): string {
    // a missing value means broken participant data: the whole formula is rejected, even if it does not use it
    for (const key of Object.keys(context))
        if (context[key] == null) throw new TypeError(`No value for ${key}`);

    return formula
        .replace(/\w+/g, (word) => {
            if (!Object.hasOwn(context, word)) return word;

            const value = context[word];

            return value < 0 ? `(${value})` : `${value}`;
        })
        .replace(FUNCTION_CALLS, 'Math.$&');
}

/**
 * Evaluates mathematical formulas with support for context variables and basic functions.
 *
 * Supported operators: +, -, *, /, %, **, ()
 * Supported functions: floor(), ceil(), round(), max(a,b), min(a,b), abs()
 *
 * Example: "3 * floor(lost_hp_percent / 10)"
 */
export function tryEvaluateFormula(
    formula: string,
    context: Record<string, number>
): number | null {
    if (formula.length > MAX_FORMULA_LENGTH) {
        console.warn(`Formula is too long: ${formula.slice(0, 100)}...`);

        return null;
    }

    try {
        const parsedFormula = substitute(formula, context);

        if (!SAFE_FORMULA.test(parsedFormula)) {
            console.warn(
                `Unsafe characters in formula: ${formula} -> ${parsedFormula}`
            );

            return null;
        }

        const result = evaluateArithmetic(parsedFormula);

        if (!Number.isFinite(result)) {
            console.warn(
                `Formula result is not a valid number: ${formula} -> ${result}`
            );

            return null;
        }

        return result;
    } catch (error) {
        console.error(`Error evaluating formula: ${formula}`, error);

        return null;
    }
}

export function evaluateFormula(
    formula: string,
    context: Record<string, number>
): number {
    return tryEvaluateFormula(formula, context) ?? 0;
}
