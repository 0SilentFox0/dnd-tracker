import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../../..');

export const SCAN_DIRS = [
    'lib',
    'components',
    'app',
    'systems',
    'types',
    'scripts',
    'data',
] as const;

const SKIP_DIRS = new Set(['node_modules', '.next', '__tests__']);

const SOURCE_FILE = /\.tsx?$/;

const TEST_FILE = /\.test\.tsx?$/;

export const ESCAPE_KINDS = {
    asNever: /\bas never\b/g,
    asUnknownAs: /\bas unknown as\b/g,
    eslintDisable: /eslint-disable/g,
    /** The old helper by name, or any `<T>(v: unknown): T => v as T` that hides casts behind a call */
    unsafeCast: /\bunsafeCast\b|<(\w+)>\(\w+: unknown\): \1 =>\s*\w+ as \1\b/g,
    /** Calls only: a JSON column read or written without a schema */
    jsonCast: /\b(?:fromJson|toInputJson|toInputJsonObject)\s*[<(]/g,
} as const;

export type EscapeKind = keyof typeof ESCAPE_KINDS;

const timesIn = (text: string, kind: EscapeKind) =>
    text.match(ESCAPE_KINDS[kind])?.length ?? 0;

export const countEscapes = (text: string): Record<EscapeKind, number> => ({
    asNever: timesIn(text, 'asNever'),
    asUnknownAs: timesIn(text, 'asUnknownAs'),
    eslintDisable: timesIn(text, 'eslintDisable'),
    unsafeCast: timesIn(text, 'unsafeCast'),
    jsonCast: timesIn(text, 'jsonCast'),
});

export const listSourceFiles = (
    rels: readonly string[] = SCAN_DIRS,
    pattern: RegExp = SOURCE_FILE
): string[] => {
    const walk = (rel: string): string[] =>
        fs
            .readdirSync(path.join(ROOT, rel), { withFileTypes: true })
            .flatMap((entry) => {
                const next = path.posix.join(rel, entry.name);

                if (entry.isDirectory())
                    return SKIP_DIRS.has(entry.name) ? [] : walk(next);

                return pattern.test(entry.name) &&
                    !TEST_FILE.test(entry.name)
                    ? [next]
                    : [];
            });

    return rels.flatMap(walk).sort();
};

export const collectTypeEscapes = (): Record<string, number> => {
    const found: Record<string, number> = {};

    for (const file of listSourceFiles()) {
        const text = fs.readFileSync(path.join(ROOT, file), 'utf8');

        const counts = countEscapes(text);

        for (const kind of Object.keys(counts) as EscapeKind[])
            if (counts[kind] > 0) found[`${file}#${kind}`] = counts[kind];
    }

    return found;
};

export const typeEscapeProblems = (
    found: Record<string, number>,
    exempt: Record<string, number>
): string[] => [
    ...Object.entries(found)
        .filter(([key, n]) => n > (exempt[key] ?? 0))
        .map(([key, n]) => `new type escape: ${key} has ${n}`),
    ...Object.entries(exempt)
        .filter(([key, max]) => (found[key] ?? 0) < max)
        .map(([key]) => `lower the entry: ${key}`),
];
