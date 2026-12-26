// pnpm ratchet:function-length [--write] [--allow-growth "<reason>"]: ratchets/function-length-exempt.json = { "<file>#<function>": lines } of functions over 120 lines as formatted (only shrinks)
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

import { formattedForLimit } from '@/lib/__tests__/helpers/formatted';
import { listSourceFiles } from '@/lib/__tests__/helpers/type-escapes';
import {
    type Counts,
    enforceNoGrowth,
    readCountsFile,
} from '@/scripts/shared/ratchet-growth';

const ROOT = path.resolve(__dirname, '../..');

export const FUNCTION_LENGTH_FILE = 'ratchets/function-length-exempt.json';

export const FUNCTION_LENGTH_LIMIT = 120;

const SCAN_DIRS = ['lib', 'components', 'app', 'systems'] as const;

type FunctionNode = ts.FunctionLikeDeclaration & { body: ts.Node };

const isFunctionWithBody = (node: ts.Node): node is FunctionNode =>
    ts.isFunctionLike(node) && 'body' in node && node.body !== undefined;

const nameOfAncestor = (node: ts.Node): string | undefined => {
    if (
        (ts.isVariableDeclaration(node) ||
            ts.isPropertyAssignment(node) ||
            ts.isPropertyDeclaration(node) ||
            ts.isClassLike(node)) &&
        node.name &&
        !ts.isObjectBindingPattern(node.name) &&
        !ts.isArrayBindingPattern(node.name)
    )
        return node.name.getText();

    if (ts.isExportAssignment(node)) return 'default';
};

/** A function without a name is called by its place: the call it is passed to, `returned`, or `default` */
const placeName = (fn: FunctionNode): string => {
    const call = fn.parent;

    if (ts.isReturnStatement(call) || ts.isArrowFunction(call))
        return 'returned';

    if (ts.isFunctionDeclaration(fn)) return 'default';

    if (!ts.isCallExpression(call) || call.expression === fn)
        return 'anonymous';

    return ts.isPropertyAccessExpression(call.expression)
        ? call.expression.name.text
        : call.expression.getText().split('\n')[0];
};

const ownName = (fn: FunctionNode): string | undefined => {
    if (ts.isConstructorDeclaration(fn)) return 'constructor';

    return fn.name?.getText();
};

/** `Outer.inner`: names of variables, properties and classes up to the enclosing function, then that function's own name */
const functionName = (fn: FunctionNode): string => {
    const parts: string[] = [];

    let node: ts.Node = fn.parent;

    while (!ts.isSourceFile(node) && !isFunctionWithBody(node)) {
        const name = nameOfAncestor(node);

        if (name) parts.unshift(name);

        node = node.parent;
    }

    const own = ownName(fn);

    if (own && own !== parts.at(-1)) parts.push(own);

    if (parts.length === 0) parts.push(placeName(fn));

    return ts.isSourceFile(node)
        ? parts.join('.')
        : `${functionName(node)}.${parts.join('.')}`;
};

/** `{ name: lines }` of the functions over `limit` lines, nested ones too; a repeated name gets `~2`, `~3` */
export const functionLengths = (
    code: string,
    fileName = 'x.tsx',
    limit = 0
): Counts => {
    const sf = ts.createSourceFile(
        fileName,
        code,
        ts.ScriptTarget.Latest,
        true
    );

    const out: Counts = {};

    const lineOf = (pos: number) => sf.getLineAndCharacterOfPosition(pos).line;

    const visit = (node: ts.Node): void => {
        const lines = lineOf(node.end) - lineOf(node.getStart(sf)) + 1;

        // a node this short has no longer function inside
        if (lines <= limit) return;

        if (isFunctionWithBody(node)) {
            const name = functionName(node);

            let key = name;

            for (let i = 2; Object.hasOwn(out, key); i++) key = `${name}~${i}`;

            out[key] = lines;
        }

        node.forEachChild(visit);
    };

    visit(sf);

    return out;
};

export const collectLongFunctions = async (): Promise<Counts> => {
    const found: Counts = {};

    for (const file of listSourceFiles(SCAN_DIRS)) {
        const code = await formattedForLimit(
            fs.readFileSync(path.join(ROOT, file), 'utf8'),
            file,
            FUNCTION_LENGTH_LIMIT
        );

        for (const [name, lines] of Object.entries(
            functionLengths(code, file, FUNCTION_LENGTH_LIMIT)
        ))
            found[`${file}#${name}`] = lines;
    }

    return found;
};

export const functionLengthProblems = (
    found: Counts,
    exempt: Counts
): string[] => [
    ...Object.entries(found)
        .filter(([key, n]) => n > (exempt[key] ?? FUNCTION_LENGTH_LIMIT))
        .map(([key, n]) =>
            key in exempt
                ? `function grew: ${key} has ${n} lines, exempt ${exempt[key]}`
                : `function over ${FUNCTION_LENGTH_LIMIT} lines: ${key} has ${n}`
        ),
    ...Object.entries(exempt)
        .filter(([key, n]) => (found[key] ?? 0) < n)
        .map(([key, n]) =>
            key in found
                ? `lower the entry: ${key} has ${found[key]}, exempt ${n}`
                : `stale entry (now short, renamed or gone): ${key}`
        ),
];

const write = async () => {
    const counts = Object.fromEntries(
        Object.entries(await collectLongFunctions()).sort(([a], [b]) =>
            a.localeCompare(b)
        )
    );

    enforceNoGrowth(
        FUNCTION_LENGTH_FILE,
        counts,
        readCountsFile(FUNCTION_LENGTH_FILE) ?? counts
    );

    fs.writeFileSync(
        path.join(ROOT, FUNCTION_LENGTH_FILE),
        `${JSON.stringify(counts, null, 4)}\n`
    );

    const lengths = Object.values(counts);

    const huge = lengths.filter((n) => n > 200).length;

    console.log(
        `${lengths.length} functions over ${FUNCTION_LENGTH_LIMIT} lines: ${huge} over 200, ${lengths.length - huge} of 121-200`
    );
};

if (require.main === module && process.argv.includes('--write'))
    void write();
