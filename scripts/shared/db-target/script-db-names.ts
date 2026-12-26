import path from 'node:path';
import ts from 'typescript';

export const DB_MODULE = 'lib/db';

/** A package keeps the name of its import, a local module is a path from the repo root without the extension */
export const PACKAGE = 'npm:';

/** An imported name; `*` is the whole module */
export interface Binding {
    module: string;
    name: string;
}

export const moduleKey = (file: string): string =>
    file.replace(/\.(tsx?|mts|cts|mjs|cjs|js)$/, '').replace(/\/index$/, '');

export function resolveModule(file: string, spec: string): string {
    if (spec.startsWith('@/'))
        return moduleKey(path.posix.normalize(spec.slice(2)));

    if (/^\.\.?(\/|$)/.test(spec))
        return moduleKey(path.posix.join(path.posix.dirname(file), spec));

    return `${PACKAGE}${spec.replace(/^node:/, '')}`;
}

const isImportCall = (node: ts.Node): node is ts.CallExpression =>
    ts.isCallExpression(node) &&
    (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) &&
            node.expression.text === 'require'));

/** The module of `import('x')` and `require('x')` */
export function importedModule(file: string, node: ts.Node): string | null {
    const spec = isImportCall(node) ? node.arguments[0] : undefined;

    return spec && ts.isStringLiteralLike(spec)
        ? resolveModule(file, spec.text)
        : null;
}

/** Drops `await`, parentheses, `!` and casts around a node */
export function outermost(node: ts.Node): ts.Node {
    const { parent } = node;

    return ts.isAwaitExpression(parent) ||
        ts.isParenthesizedExpression(parent) ||
        ts.isNonNullExpression(parent) ||
        ts.isAsExpression(parent)
        ? outermost(parent)
        : node;
}

export function innermost(node: ts.Expression): ts.Expression {
    return ts.isAwaitExpression(node) ||
        ts.isParenthesizedExpression(node) ||
        ts.isNonNullExpression(node) ||
        ts.isAsExpression(node)
        ? innermost(node.expression)
        : node;
}

export const isCallee = (node: ts.Node): boolean => {
    const whole = outermost(node);

    return (
        ts.isCallExpression(whole.parent) && whole.parent.expression === whole
    );
};

/** `import()` calls of an expression, those of functions inside it excluded */
function importCalls(node: ts.Node): ts.CallExpression[] {
    if (isImportCall(node)) return [node];

    const found: ts.CallExpression[] = [];

    ts.forEachChild(node, (child) => {
        if (!ts.isFunctionLike(child)) found.push(...importCalls(child));
    });

    return found;
}

/** The array of `await Promise.all([...])` */
function arrayOf(node: ts.Expression): ts.ArrayLiteralExpression | undefined {
    if (ts.isArrayLiteralExpression(node)) return node;

    if (ts.isAwaitExpression(node) || ts.isParenthesizedExpression(node))
        return arrayOf(node.expression);

    return ts.isCallExpression(node) && node.arguments[0]
        ? arrayOf(node.arguments[0])
        : undefined;
}

export class ScriptNames {
    readonly bound = new Map<string, Binding>();

    /** `import()` calls whose names are in `bound` */
    readonly taken = new Set<ts.Node>();

    /** Modules this file imports, for their names or for their side effects */
    readonly modules = new Set<string>();

    constructor(
        private readonly file: string,
        source: ts.SourceFile
    ) {
        this.visit(source);
    }

    private readonly visit = (node: ts.Node): void => {
        if (ts.isImportDeclaration(node)) this.addImport(node);
        else if (ts.isImportEqualsDeclaration(node)) this.addImportEquals(node);
        else if (ts.isVariableDeclaration(node) && node.initializer)
            this.addPattern(node.name, node.initializer);
        else if (ts.isCallExpression(node)) this.addThen(node);

        const target = importedModule(this.file, node);

        if (target) this.modules.add(target);

        ts.forEachChild(node, this.visit);
    };

    private addImport({ importClause, moduleSpecifier }: ts.ImportDeclaration) {
        if (importClause?.isTypeOnly || !ts.isStringLiteral(moduleSpecifier))
            return;

        const target = resolveModule(this.file, moduleSpecifier.text);

        this.modules.add(target);

        if (importClause?.name)
            this.bound.set(importClause.name.text, {
                module: target,
                name: 'default',
            });

        const named = importClause?.namedBindings;

        if (named && ts.isNamespaceImport(named))
            this.bound.set(named.name.text, { module: target, name: '*' });

        if (named && ts.isNamedImports(named))
            for (const el of named.elements)
                if (!el.isTypeOnly)
                    this.bound.set(el.name.text, {
                        module: target,
                        name: (el.propertyName ?? el.name).text,
                    });
    }

    private addImportEquals({
        name,
        moduleReference: ref,
    }: ts.ImportEqualsDeclaration) {
        if (
            ts.isExternalModuleReference(ref) &&
            ts.isStringLiteral(ref.expression)
        ) {
            const target = resolveModule(this.file, ref.expression.text);

            this.modules.add(target);
            this.bound.set(name.text, { module: target, name: '*' });
        }
    }

    /** `import('x').then(({ y }) => ...)` */
    private addThen({ expression, arguments: [callback] }: ts.CallExpression) {
        if (
            ts.isPropertyAccessExpression(expression) &&
            expression.name.text === 'then' &&
            callback &&
            ts.isFunctionLike(callback) &&
            callback.parameters[0]
        )
            this.addPattern(callback.parameters[0].name, expression.expression);
    }

    /** Names on the left of `import()`, `await import()` and `Promise.all([import(), ...])` */
    private addPattern(name: ts.BindingName, init: ts.Expression) {
        if (!ts.isArrayBindingPattern(name)) {
            this.take(name, importCalls(init)[0]);

            return;
        }

        const list = arrayOf(init);

        name.elements.forEach((el, i) => {
            const item = list?.elements[i];

            if (item && ts.isBindingElement(el))
                this.take(el.name, importCalls(item)[0]);
        });
    }

    private take(pattern: ts.BindingName, call: ts.CallExpression | undefined) {
        const target = call && importedModule(this.file, call);

        // `const x = (await import('m')).y` is not the module: the call stays loose
        if (!target || !this.isWhole(call)) return;

        if (ts.isIdentifier(pattern))
            this.bound.set(pattern.text, { module: target, name: '*' });
        else if (ts.isObjectBindingPattern(pattern))
            for (const el of pattern.elements)
                if (ts.isIdentifier(el.name))
                    this.bound.set(el.name.text, {
                        module: target,
                        name: el.dotDotDotToken
                            ? '*'
                            : (el.propertyName ?? el.name).getText(),
                    });
                else return;
        else return;

        this.taken.add(call);
    }

    private isWhole(call: ts.Node): boolean {
        const { parent } = outermost(call);

        return (
            ts.isVariableDeclaration(parent) ||
            ts.isArrayLiteralExpression(parent) ||
            (ts.isPropertyAccessExpression(parent) &&
                parent.name.text === 'then')
        );
    }
}
