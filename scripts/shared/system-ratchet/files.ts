import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

import { ROOT_SPECS } from '@/scripts/shared/systems-index';

export const ROOT = path.resolve(__dirname, '../../..');

export const SCAN_DIRS = [
    'lib',
    'app',
    'components',
    'types',
    'scripts',
] as const;

export const SYSTEM_ROOTS = ROOT_SPECS.filter((spec) => !spec.derived).map(
    (spec) => spec.file
);

const SKIP_DIRS = new Set(['node_modules', '.next', '__tests__', 'grim-icons']);

const TEST_FILE = /\.test\.tsx?$/;

const SOURCE_FILE = /\.tsx?$/;

export const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const sourceFiles = (dirs: readonly string[] = SCAN_DIRS): string[] => {
    const walk = (rel: string): string[] =>
        fs
            .readdirSync(path.join(ROOT, rel), { withFileTypes: true })
            .flatMap((e) => {
                const next = `${rel}/${e.name}`;

                if (e.isDirectory())
                    return SKIP_DIRS.has(e.name) ? [] : walk(next);

                return SOURCE_FILE.test(e.name) && !TEST_FILE.test(e.name)
                    ? [next]
                    : [];
            });

    return dirs
        .filter((d) => fs.existsSync(path.join(ROOT, d)))
        .flatMap(walk)
        .sort();
};

export const readSource = (file: string): string =>
    fs.readFileSync(path.join(ROOT, file), 'utf8');

const isLiteral = (node: ts.Node): boolean =>
    ts.isStringLiteralLike(node) ||
    ts.isTemplateHead(node) ||
    ts.isTemplateMiddleOrTemplateTail(node) ||
    ts.isRegularExpressionLiteral(node) ||
    ts.isJsxText(node);

/** Ranges where a comment mark is text */
const literalRanges = (file: string, text: string): [number, number][] => {
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest);

    const ranges: [number, number][] = [];

    const visit = (node: ts.Node): void => {
        if (isLiteral(node))
            ranges.push([
                ts.isJsxText(node) ? node.pos : node.getStart(source),
                node.end,
            ]);
        else ts.forEachChild(node, visit);
    };

    visit(source);

    return ranges;
};

const COMMENT = /\/\*[\s\S]*?\*\/|\/\/.*/g;

const stripped = new Map<string, string>();

/** The text without comments; `file` tells TypeScript from TSX */
export const stripComments = (text: string, file = 'x.tsx'): string => {
    if (!text.includes('//') && !text.includes('/*')) return text;

    const known = stripped.get(text);

    if (known !== undefined) return known;

    const literals = literalRanges(file, text);

    const comment = new RegExp(COMMENT);

    let out = '';

    let from = 0;

    let i = 0;

    for (let m = comment.exec(text); m; m = comment.exec(text)) {
        while (i < literals.length && literals[i][1] <= m.index) i += 1;

        if (i < literals.length && literals[i][0] <= m.index) {
            comment.lastIndex = literals[i][1];
            continue;
        }

        out += text.slice(from, m.index);
        from = comment.lastIndex;
    }

    out += text.slice(from);
    stripped.set(text, out);

    return out;
};
