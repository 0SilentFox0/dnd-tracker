const FUNCTIONS: Readonly<Record<string, (...args: number[]) => number>> = {
    'Math.floor': Math.floor,
    'Math.ceil': Math.ceil,
    'Math.round': Math.round,
    'Math.abs': Math.abs,
    'Math.max': Math.max,
    'Math.min': Math.min,
};

/** Nested parentheses, calls, signs and powers; real formulas stay under 10 */
export const MAX_ARITHMETIC_DEPTH = 64;

const TOKENS =
    /\s+|\/\*[^]*?\*\/|\/\/.*|\*\*|\+\+|--|Math\.\w+|\d+\.?\d*|\.\d+|[^]/g;

const TRIVIA = /^(?:\s|\/[/*])/;

const LINE_BREAK = /[\n\r\u2028\u2029]/;

const LEGACY_OCTAL = /^0[0-7]+(\.|$)/;

function toNumber(token: string): number {
    const octal = LEGACY_OCTAL.exec(token);

    if (!octal) return Number(token);

    if (octal[1]) throw new SyntaxError(`Invalid number ${token}`);

    return parseInt(token, 8);
}

/**
 * Computes a JavaScript arithmetic expression without `eval`/`new Function`, which an enforced CSP blocks.
 * Stored formulas used to run as code, so the parser keeps the language rules: precedence, `**`, comma,
 * comments, `010` = 8, a line break that ends the statement. Throws on anything else.
 */
export function evaluateArithmetic(text: string): number {
    const tokens = text.match(TOKENS) ?? [];

    let at = 0;

    let depth = 0;

    let afterLineBreak = false;

    let reachable = true;

    const skipTrivia = () => {
        afterLineBreak = false;

        while (at < tokens.length && TRIVIA.test(tokens[at])) {
            afterLineBreak ||= LINE_BREAK.test(tokens[at]);
            at += 1;
        }
    };

    const take = (): string => {
        const token = tokens[at];

        at += 1;
        skipTrivia();

        return token;
    };

    const fail = (): never => {
        throw new SyntaxError(`Unexpected ${tokens[at] ?? 'end of formula'}`);
    };

    const expect = (token: string) => {
        if (tokens[at] !== token) fail();

        take();
    };

    const nested = (parse: () => number): number => {
        depth += 1;

        if (depth > MAX_ARITHMETIC_DEPTH)
            throw new RangeError('Formula is nested too deep');

        const value = parse();

        depth -= 1;

        return value;
    };

    const callArguments = (): number[] => {
        const args: number[] = [];

        expect('(');

        while (tokens[at] !== ')') {
            args.push(nested(sum));

            if (tokens[at] !== ')') expect(',');
        }

        take();

        return args;
    };

    const primary = (): number => {
        const token = tokens[at];

        if (token === '(') {
            take();

            const value = nested(sequence);

            expect(')');

            return value;
        }

        if (token !== undefined && Object.hasOwn(FUNCTIONS, token)) {
            take();

            return FUNCTIONS[token](...callArguments());
        }

        if (token === undefined || !/\d/.test(token)) return fail();

        if (tokens[at + 1]?.startsWith('Math')) fail();

        take();

        return toNumber(token);
    };

    const operand = (): number => {
        const value = primary();

        while (tokens[at] === '(') {
            callArguments();

            if (reachable) throw new TypeError('A number is not a function');
        }

        return value;
    };

    const signed = (): number => {
        if (tokens[at] !== '-' && tokens[at] !== '+') return operand();

        const negative = take() === '-';

        const value = nested(signed);

        return negative ? -value : value;
    };

    const power = (): number => {
        const hasSign = tokens[at] === '-' || tokens[at] === '+';

        const base = signed();

        if (tokens[at] !== '**') return base;

        if (hasSign) fail();

        take();

        return base ** nested(power);
    };

    const product = (): number => {
        let value = power();

        for (;;) {
            if (tokens[at] === '*') {
                take();
                value *= power();
            } else if (tokens[at] === '/') {
                take();
                value /= power();
            } else if (tokens[at] === '%') {
                take();
                value %= power();
            } else return value;
        }
    };

    function sum(): number {
        let value = product();

        for (;;) {
            if (tokens[at] === '+') {
                take();
                value += product();
            } else if (tokens[at] === '-') {
                take();
                value -= product();
            } else return value;
        }
    }

    function sequence(): number {
        let value = sum();

        while (tokens[at] === ',') {
            take();
            value = sum();
        }

        return value;
    }

    skipTrivia();

    if (at === tokens.length || afterLineBreak) return NaN;

    const result = sequence();

    reachable = false;

    while (at < tokens.length) {
        if (!afterLineBreak) fail();

        sequence();
    }

    return result;
}
