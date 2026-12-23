import path from 'node:path';

// `from`, `import(`, `require(` or `import`, then blanks and comments, then the quoted path
const SPEC_RE =
    /(?:\bfrom|\b(?:import|require)\s*\(|\bimport(?=\s))(?:\s|\/\*[\s\S]*?\*\/|\/\/[^\n]*\n)*(['"`])([^'"`\n]+)\1/g;

/** Relative paths and `@/lib/../systems/x` become `@/systems/x`, so every spelling is the same import */
const normalized = (file: string, spec: string): string => {
    if (/^\.\.?(\/|$)/.test(spec))
        return `@/${path.posix.join(path.posix.dirname(file), spec)}`;

    return spec.startsWith('@/')
        ? `@/${path.posix.normalize(spec.slice(2))}`
        : spec;
};

/** Import paths of a source file; `file` is relative to the repo root */
export const importSpecs = (file: string, source: string): string[] =>
    [...source.matchAll(SPEC_RE)].map((m) => normalized(file, m[2]));
