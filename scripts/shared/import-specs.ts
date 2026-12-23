import path from 'node:path';

const SPEC_RE = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"`])([^'"`\n]+)\1/g;

/** Relative paths become `@/...`, so `../../systems/x` and `@/systems/x` are the same import */
const normalized = (file: string, spec: string): string =>
    /^\.\.?(\/|$)/.test(spec)
        ? `@/${path.posix.join(path.posix.dirname(file), spec)}`
        : spec;

/** Import paths of a source file; `file` is relative to the repo root */
export const importSpecs = (file: string, source: string): string[] =>
    [...source.matchAll(SPEC_RE)].map((m) => normalized(file, m[2]));
