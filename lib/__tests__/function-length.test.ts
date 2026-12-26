import { describe, expect, it } from 'vitest';

import {
    collectLongFunctions,
    FUNCTION_LENGTH_FILE,
    functionLengthProblems,
    functionLengths,
} from '@/scripts/shared/ratchets/function-length';
import { readCountsFile } from '@/scripts/shared/ratchets/growth';

const body = (n: number) => Array(n).fill('    x();').join('\n');

describe('function-length', () => {
    it('no function passes 120 lines unless exempt, none grows, no entry is stale', async () => {
        expect(
            functionLengthProblems(
                await collectLongFunctions(),
                readCountsFile(FUNCTION_LENGTH_FILE) ?? {}
            )
        ).toEqual([]);
    }, 120_000);

    it('no function passes 200 lines, listed or not', () => {
        const huge = Object.entries(
            readCountsFile(FUNCTION_LENGTH_FILE) ?? {}
        ).filter(([, lines]) => lines > 200);

        expect(huge).toEqual([]);
    });

    it('reports new, grown, shrunk and stale functions', () => {
        expect(
            functionLengthProblems(
                { 'a.ts#new': 121, 'a.ts#grown': 160, 'a.ts#shrunk': 130 },
                { 'a.ts#grown': 150, 'a.ts#shrunk': 140, 'a.ts#gone': 125 }
            )
        ).toEqual([
            'function over 120 lines: a.ts#new has 121',
            'function grew: a.ts#grown has 160 lines, exempt 150',
            'lower the entry: a.ts#shrunk has 130, exempt 140',
            'stale entry (now short, renamed or gone): a.ts#gone',
        ]);
        expect(
            functionLengthProblems({ 'a.ts#f': 150 }, { 'a.ts#f': 150 })
        ).toEqual([]);
    });
});

describe('functionLengths', () => {
    it.each([
        ['declaration', `export function run() {\n${body(3)}\n}`, 'run'],
        ['arrow const', `export const run = () => {\n${body(3)}\n};`, 'run'],
        ['async arrow', `const run = async () => {\n${body(3)}\n};`, 'run'],
        [
            'default export',
            `export default function () {\n${body(3)}\n}`,
            'default',
        ],
        [
            'memo component',
            `export const Card = memo(function Card() {\n${body(3)}\n});`,
            'Card',
        ],
        [
            'memo of an arrow',
            `export const Card = memo(() => {\n${body(3)}\n});`,
            'Card',
        ],
        [
            'forwardRef',
            `const Card = forwardRef<A, B>((p, ref) => {\n${body(3)}\n});`,
            'Card',
        ],
        [
            'class method',
            `class Store {\n  load() {\n${body(3)}\n  }\n}`,
            'Store.load',
        ],
        [
            'constructor',
            `class Store {\n  constructor() {\n${body(3)}\n  }\n}`,
            'Store.constructor',
        ],
        [
            'object method',
            `const api = {\n  load: () => {\n${body(3)}\n  },\n};`,
            'api.load',
        ],
    ])('measures a %s', (_, code, name) =>
        expect(functionLengths(code)).toEqual({ [name]: 5 })
    );

    it('counts a nested function on its own and inside its parent', () => {
        const code = `function useForm() {\n  const save = () => {\n${body(4)}\n  };\n  useEffect(() => {\n${body(2)}\n  }, []);\n}`;

        expect(functionLengths(code)).toEqual({
            useForm: 12,
            'useForm.save': 6,
            'useForm.useEffect': 4,
        });
    });

    it('keeps functions with the same name apart', () => {
        const code = `function f() {\n  useEffect(() => {\n  });\n  useEffect(() => {\n    x();\n  });\n}`;

        expect(functionLengths(code)).toEqual({
            f: 7,
            'f.useEffect': 2,
            'f.useEffect~2': 3,
        });
    });

    it('numbers only the functions over the limit, so a short one before them changes nothing', () => {
        const code = `function f() {\n  a.map(() => {\n  });\n  b.map(() => {\n${body(5)}\n  });\n}`;

        expect(functionLengths(code, 'x.tsx', 4)).toEqual({
            f: 11,
            'f.map': 7,
        });
    });

    it('names a function without a name by its place', () => {
        const code = `const make = (deps: D) => async () => {\n  x();\n};\nfunction g() {\n  const { a } = run(() => {\n    x();\n  });\n  return () => {\n  };\n}`;

        expect(functionLengths(code)).toEqual({
            make: 3,
            'make.returned': 3,
            g: 7,
            'g.run': 3,
            'g.returned': 2,
        });
    });

    it('ignores overloads and leading comments', () => {
        const code = `/** doc */\nfunction f(a: string): void;\nfunction f(a: number): void;\n// note\nfunction f(a: unknown) {\n  x();\n}`;

        expect(functionLengths(code)).toEqual({ f: 3 });
    });
});
