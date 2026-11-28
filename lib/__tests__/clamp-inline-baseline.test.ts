import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '../..');

const exempt: { file: string }[] = JSON.parse(
    fs.readFileSync(
        path.join(ROOT, 'ratchets/clamp-inline-exempt.json'),
        'utf8'
    )
);

const SCAN_DIRS = ['lib', 'app', 'components', 'types', 'scripts', 'systems'];

const SKIP_DIRS = new Set([
    'node_modules',
    '.next',
    '.git',
    '.superpowers',
    '__tests__',
]);

const isMath = (n: ts.Node, name: string): boolean =>
    ts.isCallExpression(n) &&
    ts.isPropertyAccessExpression(n.expression) &&
    ts.isIdentifier(n.expression.expression) &&
    n.expression.expression.text === 'Math' &&
    n.expression.name.text === name;

function hasInlineClamp(source: string, file = 'f.ts'): boolean {
    if (!source.includes('Math.')) return false;

    const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);

    let found = false;

    const visit = (n: ts.Node) => {
        if (found) return;

        for (const [outer, inner] of [
            ['min', 'max'],
            ['max', 'min'],
        ])
            if (
                isMath(n, outer) &&
                (n as ts.CallExpression).arguments.some((a) => isMath(a, inner))
            )
                found = true;

        ts.forEachChild(n, visit);
    };

    visit(sf);

    return found;
}

function collect(dir: string, out: string[]) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (SKIP_DIRS.has(e.name)) continue;

        const p = path.join(dir, e.name);

        if (e.isDirectory()) collect(p, out);
        else if (
            /\.tsx?$/.test(e.name) &&
            !/\.test\.tsx?$/.test(e.name) &&
            !e.name.endsWith('.d.ts') &&
            hasInlineClamp(fs.readFileSync(p, 'utf8'), p)
        )
            out.push(path.relative(ROOT, p));
    }
}

describe('clamp-inline baseline', () => {
    const files = exempt.map((e) => e.file);

    const actual: string[] = [];

    for (const dir of SCAN_DIRS) collect(path.join(ROOT, dir), actual);

    it('lists no duplicate files', () =>
        expect(new Set(files).size).toBe(files.length));

    it('does not grow: every inline clamp lives in an exempt file (use clamp from @/lib/utils/common/clamp)', () =>
        expect(actual.filter((f) => !files.includes(f))).toEqual([]));

    it('has no stale entries (remove files that no longer hold an inline clamp)', () =>
        expect(files.filter((f) => !actual.includes(f))).toEqual([]));

    it('detects both nestings', () => {
        expect(hasInlineClamp('Math.min(1, Math.max(0, x))')).toBe(true);
        expect(hasInlineClamp('Math.max(0,\n Math.min(1, x))')).toBe(true);
        expect(hasInlineClamp('Math.min(1, x)')).toBe(false);
    });
});
