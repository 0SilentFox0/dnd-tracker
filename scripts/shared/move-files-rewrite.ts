import path from 'node:path';
import ts from 'typescript';

const { posix } = path;

export const CODE_FILE = /\.(ts|tsx|mts|cts|mjs|cjs|js|jsx)$/;

const PLAIN_JS = /\.(mjs|cjs|js|jsx)$/;

const EXTENSIONS = [
    '.ts',
    '.tsx',
    '.d.ts',
    '.mts',
    '.mjs',
    '.js',
    '.cjs',
    '.json',
    '.css',
];

const MOCK_CALLS = new Set([
    'mock',
    'doMock',
    'unmock',
    'doUnmock',
    'importActual',
    'importMock',
    'importOriginal',
    'requireActual',
]);

export type Tree = {
    /** every file as it was before the moves */
    files: Set<string>;
    dirs: Set<string>;
    /** old path → new path */
    moves: Map<string, string>;
    /** new path → old path */
    origins: Map<string, string>;
    /** files loaded without the `@/` alias, as old paths */
    noAlias: Set<string>;
};

export type Edit = { start: number; end: number; text: string };

export const applyEdits = (source: string, edits: Edit[]) =>
    [...edits]
        .sort((a, b) => b.start - a.start)
        .reduce(
            (text, e) => text.slice(0, e.start) + e.text + text.slice(e.end),
            source
        );

const isRelative = (spec: string) => /^\.\.?(\/|$)/.test(spec);

const resolveBase = (base: string, files: Set<string>) => {
    const stem = base.replace(/\.(js|jsx|mjs)$/, '');

    const candidates = [
        base,
        ...EXTENSIONS.map((ext) => base + ext),
        ...(stem === base ? [] : EXTENSIONS.map((ext) => stem + ext)),
        ...EXTENSIONS.map((ext) => `${base}/index${ext}`),
    ];

    return candidates.find((c) => files.has(c));
};

export type Importer = { from: string; to: string };

/** The old path a specifier points to, or undefined for packages and unknown files. */
export function resolveSpec(spec: string, at: Importer, tree: Tree) {
    const bare = spec.replace(/[?#].*$/, '');

    if (bare.startsWith('@/')) return resolveBase(bare.slice(2), tree.files);

    if (!isRelative(bare)) return undefined;

    // a file that was moved earlier may already be written for its new place
    const dirs = [posix.dirname(at.to), posix.dirname(at.from)];

    const ordered = tree.moves.has(at.from) && at.from !== at.to;

    for (const dir of ordered && tree.files.has(at.to)
        ? dirs
        : dirs.reverse()) {
        const found = resolveBase(posix.join(dir, bare), tree.files);

        if (found) return found;
    }

    return undefined;
}

const relativeSpec = (fromDir: string, target: string) => {
    const rel = posix.relative(fromDir, target);

    return rel.startsWith('..') ? rel : `./${rel}`;
};

const writtenForm = (spec: string, oldTarget: string, newTarget: string) => {
    const base = posix.basename(spec);

    const oldBase = posix.basename(oldTarget);

    const ext = posix.extname(oldTarget);

    if (base === oldBase) return newTarget;

    if (base === oldBase.slice(0, -ext.length))
        return newTarget.slice(0, -posix.extname(newTarget).length);

    if (posix.extname(base) && base.startsWith(oldBase.slice(0, -ext.length)))
        return (
            newTarget.slice(0, -posix.extname(newTarget).length) +
            posix.extname(base)
        );

    // the specifier named the folder of an index file
    const stem = newTarget.slice(0, -posix.extname(newTarget).length);

    return stem.replace(/\/index$/, '');
};

// `new URL('../../', import.meta.url)` in a moved file
const nextFolderSpec = (spec: string, at: Importer, tree: Tree) => {
    if (!isRelative(spec) || at.from === at.to) return undefined;

    const target = posix.join(posix.dirname(at.from), spec).replace(/\/$/, '');

    if (target !== '.' && !tree.dirs.has(target)) return undefined;

    const rel = posix.relative(posix.dirname(at.to), target) || '.';

    const next = spec.endsWith('/') ? `${rel}/` : rel;

    return next === spec ? undefined : next;
};

/** The new specifier, or undefined when the old one still works. */
export function nextSpec(spec: string, at: Importer, tree: Tree) {
    const oldTarget = resolveSpec(spec, at, tree);

    if (!oldTarget) return nextFolderSpec(spec, at, tree);

    const newTarget = tree.moves.get(oldTarget) ?? oldTarget;

    const suffix = spec.slice(spec.replace(/[?#].*$/, '').length);

    const written = writtenForm(
        spec.slice(0, spec.length - suffix.length),
        oldTarget,
        newTarget
    );

    if (spec.startsWith('@/'))
        return newTarget === oldTarget ? undefined : `@/${written}${suffix}`;

    const newDir = posix.dirname(at.to);

    const stillWorks =
        posix.join(newDir, spec.slice(0, spec.length - suffix.length)) ===
        written;

    if (stillWorks) return undefined;

    const sameFolder = posix.dirname(newTarget) === newDir;

    const next =
        sameFolder || PLAIN_JS.test(at.from) || tree.noAlias.has(at.from)
            ? relativeSpec(newDir, written)
            : `@/${written}`;

    return next + suffix === spec ? undefined : next + suffix;
}

const calledName = (call: ts.CallExpression) => {
    const callee = call.expression;

    if (callee.kind === ts.SyntaxKind.ImportKeyword) return 'import';

    if (ts.isIdentifier(callee)) return callee.text;

    if (!ts.isPropertyAccessExpression(callee)) return '';

    const owner = callee.expression.getText();

    if (owner === 'vi' || owner === 'jest') return callee.name.text;

    return `${owner}.${callee.name.text}`;
};

const takesModule = (name: string) =>
    name === 'import' ||
    name === 'require' ||
    name === 'require.resolve' ||
    MOCK_CALLS.has(name);

const specNode = (node: ts.Node): ts.Node | undefined => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node))
        return node.moduleSpecifier;

    if (ts.isExternalModuleReference(node)) return node.expression;

    if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument))
        return node.argument.literal;

    if (ts.isModuleDeclaration(node)) return node.name;

    if (ts.isCallExpression(node) && takesModule(calledName(node)))
        return node.arguments[0];

    if (
        ts.isNewExpression(node) &&
        node.expression.getText() === 'URL' &&
        node.arguments?.[1]?.getText() === 'import.meta.url'
    )
        return node.arguments[0];

    return undefined;
};

export type Literal = { start: number; end: number; value: string };

const literalOf = (node: ts.Node, sf: ts.SourceFile): Literal | undefined =>
    ts.isStringLiteralLike(node)
        ? {
              start: node.getStart(sf) + 1,
              end: node.getEnd() - 1,
              value: node.text,
          }
        : undefined;

type DirCall = { start: number; end: number; parts: string[] };

const dirCall = (node: ts.Node, sf: ts.SourceFile): DirCall | undefined => {
    if (!ts.isCallExpression(node)) return undefined;

    if (!/(^|\.)(join|resolve)$/.test(node.expression.getText(sf)))
        return undefined;

    const [first, ...rest] = node.arguments;

    if (
        !first ||
        !/^(__dirname|import\.meta\.dirname)$/.test(first.getText(sf))
    )
        return undefined;

    // only the leading literals name a place; a variable tail keeps its meaning
    const end = rest.findIndex((a) => !ts.isStringLiteralLike(a));

    const literals = end < 0 ? rest : rest.slice(0, end);

    const parts = literals.flatMap((a) =>
        ts.isStringLiteralLike(a) ? a.text : []
    );

    if (!literals.length) return undefined;

    return {
        start: literals[0]!.getStart(sf),
        end: literals[literals.length - 1]!.getEnd(),
        parts,
    };
};

export function scanCode(file: string, source: string) {
    const sf = ts.createSourceFile(
        file,
        source,
        ts.ScriptTarget.Latest,
        true,
        /x$/.test(file) ? ts.ScriptKind.TSX : undefined
    );

    const specs: Literal[] = [];

    const dirCalls: DirCall[] = [];

    const visit = (node: ts.Node) => {
        const spec = specNode(node);

        const literal = spec && literalOf(spec, sf);

        if (literal) specs.push(literal);

        const call = dirCall(node, sf);

        if (call) dirCalls.push(call);

        ts.forEachChild(node, visit);
    };

    visit(sf);

    return { specs, dirCalls };
}

const dirEdits = (calls: DirCall[], at: Importer, tree: Tree): Edit[] => {
    if (at.from === at.to) return [];

    return calls.flatMap(({ start, end, parts }) => {
        const oldTarget = posix.join(posix.dirname(at.from), ...parts);

        const target = tree.moves.get(oldTarget) ?? oldTarget;

        const isRoot = oldTarget === '.';

        if (!isRoot && !tree.files.has(oldTarget) && !tree.dirs.has(oldTarget))
            return [];

        const rel = posix.relative(posix.dirname(at.to), target) || '.';

        return rel === posix.join(...parts)
            ? []
            : [{ start, end, text: `'${rel}'` }];
    });
};

export function rewriteCode(source: string, at: Importer, tree: Tree) {
    const { specs, dirCalls } = scanCode(at.from, source);

    const edits = specs.flatMap(({ start, end, value }) => {
        const text = nextSpec(value, at, tree);

        return text === undefined ? [] : [{ start, end, text }];
    });

    return applyEdits(source, [...edits, ...dirEdits(dirCalls, at, tree)]);
}

const CSS_REF = /(@import\s+['"]|url\(\s*['"]?)([^'")\s]+)/g;

export const rewriteCss = (source: string, at: Importer, tree: Tree) =>
    source.replace(CSS_REF, (whole, head: string, spec: string) => {
        const relative = /^(@\/|\.|\/|[a-z]+:|#)/.test(spec)
            ? spec
            : `./${spec}`;

        const next = nextSpec(relative, at, tree);

        return next === undefined ? whole : head + next;
    });

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Rewrites whole repo paths written anywhere in a text, with and without extension. */
export function pathRewriter(moves: Map<string, string>) {
    const table = new Map<string, string>();

    for (const [from, to] of moves) {
        table.set(from, to);

        if (CODE_FILE.test(from))
            table.set(from.replace(CODE_FILE, ''), to.replace(CODE_FILE, ''));
    }

    if (!table.size) return (text: string) => text;

    const names = [...table.keys()]
        .sort((a, b) => b.length - a.length)
        .map(escape)
        .join('|');

    const pattern = new RegExp(
        `(?<=^|[^\\w./\\-]|@/|(?<![\\w\\-])\\.{1,2}/)(?:${names})(?![\\w\\-/*]|\\.\\w)`,
        'gm'
    );

    return (text: string) =>
        text.replace(pattern, (name) => table.get(name) ?? name);
}

type Json = unknown;
type Compare = (a: string, b: string) => number;

const COMPARATORS: Compare[] = [
    (a, b) => (a < b ? -1 : a > b ? 1 : 0),
    (a, b) => a.localeCompare(b),
];

const nameOf = (item: Json): string | undefined => {
    if (typeof item === 'string') return item;

    if (item && typeof item === 'object' && 'file' in item)
        return typeof item.file === 'string' ? item.file : undefined;

    return undefined;
};

const orderOf = (names: string[]) =>
    COMPARATORS.find((compare) =>
        names.every((n, i) => i === 0 || compare(names[i - 1]!, n) <= 0)
    );

const renameJson = (value: Json, rename: (s: string) => string): Json => {
    if (typeof value === 'string') return rename(value);

    if (Array.isArray(value)) {
        const names = value.flatMap((v) => nameOf(v) ?? []);

        const compare =
            names.length === value.length ? orderOf(names) : undefined;

        const next = value.map((v) => renameJson(v, rename));

        return compare
            ? next.sort((a, b) => compare(nameOf(a)!, nameOf(b)!))
            : next;
    }

    if (!value || typeof value !== 'object') return value;

    const compare = orderOf(Object.keys(value));

    const entries = Object.entries(value).map(
        ([k, v]) => [rename(k), renameJson(v, rename)] as const
    );

    return Object.fromEntries(
        compare ? entries.sort((a, b) => compare(a[0], b[0])) : entries
    );
};

/** Renames inside a JSON list and keeps it sorted the way it was; text replace if the layout is custom. */
export function rewriteJson(source: string, rename: (s: string) => string) {
    const indent = /\n([ \t]+)/.exec(source)?.[1] ?? '    ';

    const print = (value: Json) => `${JSON.stringify(value, null, indent)}\n`;

    const parsed: Json = JSON.parse(source);

    if (print(parsed) !== source) return rename(source);

    return print(renameJson(parsed, rename));
}
