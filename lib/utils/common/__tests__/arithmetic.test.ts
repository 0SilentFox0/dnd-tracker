import { describe, expect, it } from 'vitest';

import {
    evaluateArithmetic,
    MAX_ARITHMETIC_DEPTH,
} from '@/lib/utils/common/arithmetic';
import { mulberry32, pick, randInt, type Rng } from '@/lib/utils/common/rng';

/** What the formulas meant while they ran as code: the reference for the parser */
function asCode(text: string): number | null {
    try {
        const value: unknown = new Function(`return ${text};`)();

        return typeof value === 'number' && Number.isFinite(value)
            ? value
            : null;
    } catch {
        return null;
    }
}

function parsed(text: string): number | null {
    try {
        const value = evaluateArithmetic(text);

        return Number.isFinite(value) ? value : null;
    } catch {
        return null;
    }
}

const OPERATORS = ['+', '-', '*', '/', '%', '**'];

const GAPS = ['', '', ' ', '  ', '\t', '\n', ' /* 1 */ ', ' // 2\n'];

const NUMBERS = ['0', '1', '7', '20', '2.5', '.5', '3.', '010', '08', '99999999999999999999999'];

const NOISE = [...'0123456789.+-*/%(), \n', '**', '//', '\u00a0', '\u2028'];

function expression(rnd: Rng, depth: number): string {
    const inner = () => expression(rnd, depth - 1);

    const gap = () => pick(rnd, GAPS);

    switch (depth > 0 ? randInt(rnd, 8) : 0) {
        case 0:
        case 1:
            return pick(rnd, NUMBERS);
        case 2:
        case 3:
        case 4:
            return `${inner()}${gap()}${pick(rnd, OPERATORS)}${gap()}${inner()}`;
        case 5:
            return `(${gap()}${inner()})`;
        case 6:
            return `${pick(rnd, ['-', '+', '- '])}${inner()}`;
        default:
            return pick(rnd, [
                () => `Math.${pick(rnd, ['floor', 'ceil', 'round', 'abs'])}(${inner()})`,
                () => `Math.${pick(rnd, ['max', 'min'])}(${inner()},${gap()}${inner()})`,
                () => `Math.${pick(rnd, ['max', 'min'])}()`,
            ])();
    }
}

function damaged(rnd: Rng, text: string): string {
    const at = randInt(rnd, text.length + 1);

    return rnd() < 0.5
        ? text.slice(0, at) + text.slice(at + 1)
        : text.slice(0, at) + pick(rnd, NOISE) + text.slice(at);
}

const COMMENT = /\/\*[^]*?\*\/|\/\/.*/g;

// accidents the parser rejects: a regex literal, a function that is not called, `--f()` on its own line; `Math .f` never passes the whitelist
const DROPPED = /(?:^|[-+*/%(,\n])\s*\/|Math\.\w*(?![\w(])|Math(?!\.)|--|\+\+/;

describe('evaluateArithmetic', () => {
    it.each<[string, number | null]>([
        ['2 + 3 * 4', 14],
        ['(2 + 3) * 4', 20],
        ['20 - 4 - 3', 13],
        ['100 / 10 / 5', 2],
        ['-7 % 3', -1],
        ['7 % -3', 1],
        ['- - 5', 5],
        ['5 - -5', 10],
        ['5+-5', 0],
        ['2 ** 3 ** 2', 512],
        ['2 ** -1', 0.5],
        ['(-2) ** 2', 4],
        ['Math.max(1, 2, 3)', 3],
        ['Math.max(1, 2,)', 2],
        ['Math.floor (3.5)', 3],
        ['Math.round(-2.5)', -2],
        ['Math.round(-0.4)', -0],
        ['0.1 + 0.2', 0.1 + 0.2],
        ['5.', 5],
        ['.5', 0.5],
        ['1, 2', 2],
        ['010', 8],
        ['08.5', 8.5],
        ['10 // 3', 10],
        ['1 /* 2 */ + 3', 4],
        ['1 +\n2', 3],
        ['5\n6', 5],
        ['\n5', null],
        ['1 / 0', null],
        ['-1 / 0', null],
        ['0 / 0', null],
        ['5 % 0', null],
        ['Math.max()', null],
        ['Math.floor()', null],
        ['', null],
        [' ', null],
        ['-2 ** 2', null],
        ['5--5', null],
        ['5++5', null],
        ['1 2', null],
        ['1.2.3', null],
        ['010.5', null],
        ['1.5.', null],
        ['.', null],
        ['3 *', null],
        ['* 3', null],
        ['(1', null],
        ['1)', null],
        ['()', null],
        ['(1,)', null],
        ['Math.max(,)', null],
        ['Math.max(1 2)', null],
        ['5(3)', null],
        ['(5)(3)', null],
        ['Math.floor(1)(2)', null],
        ['5Math.floor(1)', null],
        ['Math.floor', null],
        ['Math.random()', null],
        ['Math.constructor(1)', null],
        ['constructor', null],
        ['1 /* 2', null],
    ])('%j is %j, exactly as the same code', (text, expected) => {
        expect(parsed(text)).toBe(expected);

        if (!/random|constructor/.test(text))
            expect(asCode(text)).toBe(expected);
    });

    it('agrees with the language on generated and damaged expressions', () => {
        const rnd = mulberry32(20261223);

        const mismatches: string[] = [];

        let finite = 0;

        for (let i = 0; i < 10_000; i++) {
            const whole = expression(rnd, 1 + randInt(rnd, 5));

            const text = i % 2 ? whole : damaged(rnd, whole);

            if (DROPPED.test(text.replace(COMMENT, '\n'))) continue;

            const expected = asCode(text);

            if (expected !== null) finite += 1;

            if (!Object.is(parsed(text), expected))
                mismatches.push(JSON.stringify(text));
        }

        expect(mismatches).toEqual([]);
        expect(finite).toBeGreaterThan(3000);
    });

    it.each([
        ['parentheses', (n: number) => `${'('.repeat(n)}1${')'.repeat(n)}`],
        ['calls', (n: number) => `${'Math.abs('.repeat(n)}1${')'.repeat(n)}`],
        ['signs', (n: number) => `${'- '.repeat(n)}1`],
        ['powers', (n: number) => `1${'**1'.repeat(n)}`],
    ])('bounds the depth of nested %s', (_, nest) => {
        expect(Math.abs(evaluateArithmetic(nest(MAX_ARITHMETIC_DEPTH)))).toBe(1);
        expect(() => evaluateArithmetic(nest(MAX_ARITHMETIC_DEPTH + 1))).toThrow(
            RangeError
        );
        expect(() => evaluateArithmetic(nest(100_000))).toThrow(RangeError);
    });
});
