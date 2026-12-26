import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

import { listSourceFiles } from './type-escapes';

const ROOT = path.resolve(__dirname, '../../..');

const RECORDS = new Set(['record', 'partialRecord', 'looseRecord']);

const LIMITS = new Set(['max', 'length']);

const calledName = (node: ts.Node): string | null =>
    ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)
        ? node.expression.name.text
        : null;

const isZod = (node: ts.Expression): boolean =>
    ts.isIdentifier(node) && node.text === 'z';

/** `z.array(x)` or `x.array()`; `z.record` and its kin; `z.map` and `z.set` */
function listKind(node: ts.CallExpression): string | null {
    const name = calledName(node);

    if (!name || !ts.isPropertyAccessExpression(node.expression)) return null;

    const onZod = isZod(node.expression.expression);

    if (name === 'array' && (onZod || node.arguments.length === 0))
        return 'array';

    return onZod && (RECORDS.has(name) || name === 'map' || name === 'set')
        ? name
        : null;
}

function limitedInChain(node: ts.Node): boolean {
    let at = node;

    while (
        ts.isPropertyAccessExpression(at.parent) &&
        at.parent.expression === at &&
        ts.isCallExpression(at.parent.parent) &&
        at.parent.parent.expression === at.parent
    ) {
        if (LIMITS.has(at.parent.name.text)) return true;

        at = at.parent.parent;
    }

    return false;
}

/** A record of listed keys cannot outgrow the list */
const hasListedKeys = (node: ts.CallExpression): boolean =>
    node.arguments.length > 0 &&
    ['enum', 'literal'].includes(calledName(node.arguments[0]) ?? '');

/** Lines of the lists and records that accept any number of entries */
export function unboundedLists(code: string, file = 'schema.ts'): number[] {
    if (!/\bz\s*\.|\.array\(\)/.test(code)) return [];

    const source = ts.createSourceFile(
        file,
        code,
        ts.ScriptTarget.Latest,
        true
    );

    const lines: number[] = [];

    const visit = (node: ts.Node) => {
        if (ts.isCallExpression(node)) {
            const kind = listKind(node);

            const bounded =
                kind === 'array' || kind === 'set' || kind === 'map'
                    ? limitedInChain(node)
                    : kind !== null && hasListedKeys(node);

            if (kind && !bounded)
                lines.push(
                    source.getLineAndCharacterOfPosition(
                        node.expression.getEnd()
                    ).line + 1
                );
        }

        ts.forEachChild(node, visit);
    };

    visit(source);

    return lines;
}

/** Lines by file. The helper itself is where a record gets its limit. */
export const collectUnboundedLists = (): Record<string, number[]> =>
    Object.fromEntries(
        listSourceFiles(['app', 'lib', 'systems'])
            .filter((file) => file !== 'lib/utils/common/records/bounded-record.ts')
            .map(
                (file) =>
                    [
                        file,
                        unboundedLists(
                            fs.readFileSync(path.join(ROOT, file), 'utf8'),
                            file
                        ),
                    ] as const
            )
            .filter(([, lines]) => lines.length > 0)
    );

export type UnboundedExempt = { file: string; count: number; reason: string };

export const unboundedProblems = (
    found: Record<string, number[]>,
    exempt: readonly UnboundedExempt[]
): string[] => {
    const allowed = new Map(exempt.map((e) => [e.file, e]));

    return [
        ...Object.entries(found)
            .filter(
                ([file, lines]) => lines.length > (allowed.get(file)?.count ?? 0)
            )
            .map(
                ([file, lines]) =>
                    `${file}:${lines.join(',')} give the list a .max(), the record a boundedRecord()`
            ),
        ...exempt
            .filter(({ file, count }) => (found[file]?.length ?? 0) < count)
            .map(({ file }) => `lower the entry: ${file}`),
        ...exempt
            .filter(({ reason }) => !reason.trim())
            .map(({ file }) => `no reason: ${file}`),
    ];
};
