import path from 'node:path';
import ts from 'typescript';

export const GUARD = 'assertSeedTarget';

const DB_MODULE = /(^|\/)lib\/db$/;

const READS = new Set([
    'aggregate',
    'count',
    'findFirst',
    'findFirstOrThrow',
    'findMany',
    'findUnique',
    'findUniqueOrThrow',
    'groupBy',
]);

const NEUTRAL = new Set(['$connect', '$disconnect', '$on']);

const WRITE_SQL =
    /\b(insert|update|delete|truncate|alter|drop|create|merge|call)\b/i;

export interface ScriptDbUse {
    ownClient: boolean;
    guarded: boolean;
    /** The client is used for more than plain reads, or handed to other code. */
    writes: boolean;
    /** Modules outside `scripts/` whose imported functions are called here. */
    calls: string[];
    /** Other scripts this one imports, statically or with `import()`. */
    scripts: string[];
}

const specOf = (node: ts.Node | undefined) =>
    node && ts.isStringLiteralLike(node) ? node.text : null;

function dynamicSpecs(node: ts.Node): string[] {
    const own =
        ts.isCallExpression(node) &&
        node.expression.kind === ts.SyntaxKind.ImportKeyword
            ? specOf(node.arguments[0])
            : null;

    const nested: string[] = [];

    ts.forEachChild(node, (child) => {
        nested.push(...dynamicSpecs(child));
    });

    return own ? [own, ...nested] : nested;
}

/** Local name -> module, for value imports and for names destructured from `import()`. */
function bindings(source: ts.SourceFile): Map<string, string> {
    const found = new Map<string, string>();

    const bindPattern = (name: ts.BindingName, init: ts.Expression) => {
        const specs = dynamicSpecs(init);

        const take = (pattern: ts.BindingName, spec: string | undefined) => {
            if (spec && ts.isIdentifier(pattern)) found.set(pattern.text, spec);
            else if (spec && ts.isObjectBindingPattern(pattern))
                pattern.elements.forEach((el) => take(el.name, spec));
        };

        if (ts.isArrayBindingPattern(name))
            name.elements.forEach((el, i) => {
                if (ts.isBindingElement(el)) take(el.name, specs[i]);
            });
        else take(name, specs[0]);
    };

    const visit = (node: ts.Node) => {
        if (ts.isImportDeclaration(node) && !node.importClause?.isTypeOnly) {
            const spec = specOf(node.moduleSpecifier);

            const clause = node.importClause;

            const named = clause?.namedBindings;

            if (spec && clause?.name) found.set(clause.name.text, spec);

            if (spec && named && ts.isNamespaceImport(named))
                found.set(named.name.text, spec);

            if (spec && named && ts.isNamedImports(named))
                named.elements
                    .filter((el) => !el.isTypeOnly)
                    .forEach((el) => found.set(el.name.text, spec));
        }

        if (ts.isVariableDeclaration(node) && node.initializer)
            bindPattern(node.name, node.initializer);

        ts.forEachChild(node, visit);
    };

    visit(source);

    return found;
}

const isDeclarationName = (node: ts.Identifier) =>
    ts.isImportSpecifier(node.parent) ||
    ts.isImportClause(node.parent) ||
    ts.isTypeQueryNode(node.parent) ||
    ((ts.isBindingElement(node.parent) ||
        ts.isVariableDeclaration(node.parent)) &&
        node.parent.name === node) ||
    (ts.isPropertyAccessExpression(node.parent) && node.parent.name === node) ||
    (ts.isPropertyAssignment(node.parent) && node.parent.name === node);

function isPlainRead(client: ts.Identifier): boolean {
    const access = client.parent;

    if (!ts.isPropertyAccessExpression(access)) return false;

    if (NEUTRAL.has(access.name.text)) return true;

    const use = access.parent;

    if (access.name.text === '$queryRaw')
        return (
            ts.isTaggedTemplateExpression(use) &&
            !WRITE_SQL.test(use.template.getText())
        );

    return (
        ts.isPropertyAccessExpression(use) &&
        use.expression === access &&
        READS.has(use.name.text)
    );
}

export function scriptDbUse(file: string, text: string): ScriptDbUse {
    const source = ts.createSourceFile(
        file,
        text,
        ts.ScriptTarget.Latest,
        true
    );

    const bound = bindings(source);

    const clients = new Set(
        [...bound]
            .filter(([name, spec]) => name === 'prisma' && DB_MODULE.test(spec))
            .map(([name]) => name)
    );

    const use = { ownClient: false, guarded: false, writes: false };

    const called = new Set<string>();

    const visit = (node: ts.Node) => {
        if (
            ts.isNewExpression(node) &&
            node.expression.getText() === 'PrismaClient'
        )
            use.ownClient = true;

        if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
            const name = node.expression.text;

            const spec = bound.get(name);

            if (name === GUARD) use.guarded = true;
            else if (spec) called.add(spec);
        }

        if (
            ts.isIdentifier(node) &&
            clients.has(node.text) &&
            !isDeclarationName(node) &&
            !isPlainRead(node)
        )
            use.writes = true;

        ts.forEachChild(node, visit);
    };

    visit(source);

    const local = (spec: string) =>
        spec.startsWith('@/')
            ? spec.slice(2)
            : spec.startsWith('.')
              ? path.posix.join(path.posix.dirname(file), spec)
              : null;

    const isScript = (target: string) => target.startsWith('scripts/');

    const locals = (specs: Iterable<string>) =>
        [...specs].map(local).filter((t): t is string => !!t);

    return {
        ...use,
        writes: use.writes || use.ownClient,
        calls: locals(called).filter((t) => !isScript(t)),
        scripts: [
            ...new Set(
                locals([
                    ...source.statements
                        .filter(ts.isImportDeclaration)
                        .filter((s) => !s.importClause?.isTypeOnly)
                        .map((s) => specOf(s.moduleSpecifier) ?? ''),
                    ...dynamicSpecs(source),
                ]).filter(isScript)
            ),
        ],
    };
}

const moduleKey = (file: string) =>
    file.replace(/\.(tsx?|mts|mjs|js)$/, '').replace(/\/index$/, '');

/** Scripts that can write to the database while neither they nor every script importing them call the guard (or are in `trusted`). */
export function unguardedScripts(
    sources: Record<string, string>,
    holdsClient: (module: string) => boolean,
    trusted: ReadonlySet<string> = new Set()
): string[] {
    const uses = Object.entries(sources).map(([file, text]) => ({
        file,
        ...scriptDbUse(file, text),
    }));

    const guarded = new Set([
        ...trusted,
        ...uses.filter((u) => u.guarded).map((u) => u.file),
    ]);

    const importers = new Map<string, string[]>();

    for (const { file, scripts } of uses)
        for (const target of scripts.map(moduleKey))
            importers.set(target, [...(importers.get(target) ?? []), file]);

    const covered = (file: string, seen: string[]): boolean => {
        if (guarded.has(file)) return true;

        const next = (importers.get(moduleKey(file)) ?? []).filter(
            (f) => !seen.includes(f)
        );

        return next.length > 0 && next.every((f) => covered(f, [...seen, f]));
    };

    return uses
        .filter((u) => u.writes || u.calls.some(holdsClient))
        .map((u) => u.file)
        .filter((file) => !covered(file, [file]))
        .sort();
}
