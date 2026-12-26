import ts from 'typescript';

import {
    type Binding,
    DB_MODULE,
    importedModule,
    innermost,
    outermost,
    PACKAGE,
    resolveModule,
    ScriptNames,
} from './script-db-names';

export const GUARD = 'assertSeedTarget';

/** Guards by `module#name`, with the number of arguments each needs */
const GUARDS = new Map([
    [`scripts/shared/db-target/seed-target#${GUARD}`, 2],
    ['scripts/shared/db-target/local-target#assertLocalTarget', 1],
]);

export const CLIENT_PACKAGES = new Set(
    ['pg', 'postgres', '@supabase/supabase-js'].map((name) => PACKAGE + name)
);

const CLIENT_COMMAND = /\b(psql|pg_restore|createdb|dropdb)\b/;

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

const TABLE_WRITES = new Set(['insert', 'update', 'upsert', 'delete']);

const WRITE_SQL =
    /\b(insert|update|delete|truncate|alter|drop|create|merge|call)\b/i;

/** Whether a name imported from outside this file can write to the database */
export type IsWriter = (binding: Binding) => boolean;

function isTypePosition(node: ts.Node): boolean {
    for (let n = node.parent; n; n = n.parent) {
        if (ts.isExpressionWithTypeArguments(n)) return false;

        if (
            ts.isTypeNode(n) ||
            ts.isTypeAliasDeclaration(n) ||
            ts.isInterfaceDeclaration(n)
        )
            return true;

        if (ts.isExpression(n) || ts.isStatement(n)) return false;
    }

    return false;
}

export function isValueUse(node: ts.Identifier): boolean {
    const parent = node.parent as ts.Node & {
        name?: ts.Node;
        propertyName?: ts.Node;
    };

    if (ts.isShorthandPropertyAssignment(parent)) return true;

    return (
        parent.name !== node &&
        parent.propertyName !== node &&
        !isTypePosition(node)
    );
}

/** Functions of an expression that run later; one passed to a call counts as run on the spot */
function laterFunctions(node: ts.Node): ts.Node[] {
    if (ts.isFunctionLike(node) || ts.isClassExpression(node)) return [node];

    if (ts.isCallExpression(node) || ts.isNewExpression(node)) return [];

    const found: ts.Node[] = [];

    ts.forEachChild(node, (child) => {
        found.push(...laterFunctions(child));
    });

    return found;
}

const isExported = (node: ts.Statement): boolean =>
    ts.canHaveModifiers(node) &&
    !!ts
        .getModifiers(node)
        ?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);

const DEFAULT = 'default';

type Exported = [name: string, what: string | ts.Node | Binding];

export class Script {
    readonly source: ts.SourceFile;

    readonly names: ScriptNames;

    /** Functions and classes by the name they are declared under, whatever the scope */
    readonly declared = new Map<string, ts.Node[]>();

    readonly later = new Set<ts.Node>();

    private readonly values = new Map<string, ts.Expression>();

    private readonly runsCommands: boolean;

    private readonly buildsSql: boolean;

    constructor(
        readonly file: string,
        text: string
    ) {
        this.source = ts.createSourceFile(
            file,
            text,
            ts.ScriptTarget.Latest,
            true
        );
        this.names = new ScriptNames(file, this.source);
        this.runsCommands = this.names.modules.has(`${PACKAGE}child_process`);
        this.buildsSql = /\bPrisma\s*\.\s*raw\b/.test(text);
        this.declare(this.source);
    }

    private readonly declare = (node: ts.Node): void => {
        if (ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node))
            this.add(node.name?.text ?? DEFAULT, [node]);

        if (
            ts.isVariableDeclaration(node) &&
            ts.isIdentifier(node.name) &&
            node.initializer
        ) {
            this.add(node.name.text, laterFunctions(node.initializer));
            this.values.set(node.name.text, node.initializer);
        }

        ts.forEachChild(node, this.declare);
    };

    private add(name: string, functions: ts.Node[]) {
        this.declared.set(name, [
            ...(this.declared.get(name) ?? []),
            ...functions,
        ]);
        functions.forEach((fn) => this.later.add(fn));
    }

    isGuardCall(node: ts.Node): boolean {
        if (!ts.isCallExpression(node) || !ts.isIdentifier(node.expression))
            return false;

        const callee = this.names.bound.get(node.expression.text);

        const needed = callee && GUARDS.get(`${callee.module}#${callee.name}`);

        return (
            !!needed &&
            node.arguments.length >= needed &&
            node.arguments[1]?.kind !== ts.SyntaxKind.TrueKeyword
        );
    }

    /** What this very node can write with, or null */
    writeAt(node: ts.Node, isWriter: IsWriter): string | null {
        if (ts.isNewExpression(node))
            return this.isOwnClient(node) ? 'PrismaClient' : null;

        if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node))
            return this.runsCommands
                ? (CLIENT_COMMAND.exec(node.text)?.[0] ?? null)
                : null;

        if (ts.isCallExpression(node))
            return this.looseImport(node, isWriter) ?? this.supabaseWrite(node);

        if (!ts.isIdentifier(node) || !isValueUse(node)) return null;

        const binding = this.names.bound.get(node.text);

        if (!binding) return null;

        const writes =
            binding.module === DB_MODULE
                ? !this.isPlainRead(node, binding.name === '*')
                : isWriter(binding);

        return writes ? node.text : null;
    }

    isOwnClient(node: ts.NewExpression): boolean {
        const { expression: type } = node;

        if (ts.isPropertyAccessExpression(type))
            return type.name.text === 'PrismaClient';

        return (
            ts.isIdentifier(type) &&
            (this.names.bound.get(type.text)?.name ?? type.text) ===
                'PrismaClient'
        );
    }

    /** `import()` whose result goes somewhere else than into a named variable */
    private looseImport(node: ts.CallExpression, isWriter: IsWriter) {
        const target = importedModule(this.file, node);

        if (!target || this.names.taken.has(node)) return null;

        const whole = outermost(node);

        if (
            ts.isExpressionStatement(whole.parent) ||
            ts.isVoidExpression(whole.parent)
        )
            return null;

        const writes =
            target === DB_MODULE
                ? !this.isPlainRead(whole, true)
                : isWriter({ module: target, name: '*' });

        return writes ? `import of ${target}` : null;
    }

    /** `.rpc()`, or a write on `.from(table)`, also through a variable; Storage has `.from(bucket)` too */
    private supabaseWrite({ expression }: ts.CallExpression): string | null {
        if (!ts.isPropertyAccessExpression(expression)) return null;

        const method = expression.name.text;

        if (method === 'rpc') return '.rpc()';

        if (!TABLE_WRITES.has(method)) return null;

        const table = this.origin(expression.expression);

        const writes =
            ts.isCallExpression(table) &&
            ts.isPropertyAccessExpression(table.expression) &&
            table.expression.name.text === 'from' &&
            !this.isStorage(table.expression.expression);

        return writes ? `.from().${method}()` : null;
    }

    private isStorage(node: ts.Expression): boolean {
        const from = this.origin(node);

        return (
            (ts.isPropertyAccessExpression(from) ? from.name : from)
                .getText() === 'storage'
        );
    }

    /** The value a variable was declared with, `await`, brackets and casts dropped */
    private origin(
        node: ts.Expression,
        seen = new Set<string>()
    ): ts.Expression {
        const bare = innermost(node);

        if (!ts.isIdentifier(bare) || seen.has(bare.text)) return bare;

        const value = this.values.get(bare.text);

        return value ? this.origin(value, seen.add(bare.text)) : bare;
    }

    private isPlainRead(node: ts.Node, isModule: boolean): boolean {
        const { parent } = node;

        if (!ts.isPropertyAccessExpression(parent)) return false;

        if (isModule)
            return (
                parent.name.text === 'prisma' && this.isPlainRead(parent, false)
            );

        if (NEUTRAL.has(parent.name.text)) return true;

        const use = parent.parent;

        if (parent.name.text === '$queryRaw')
            return (
                ts.isTaggedTemplateExpression(use) &&
                !this.buildsSql &&
                !WRITE_SQL.test(use.template.getText())
            );

        return (
            ts.isPropertyAccessExpression(use) &&
            use.expression === parent &&
            READS.has(use.name.text)
        );
    }

    /** `[exported name, what it is]`: a local name, an expression or a name of another module */
    exports(): Exported[] {
        return this.source.statements.flatMap((s): Exported[] => {
            if (ts.isExportDeclaration(s)) return this.exportList(s);

            if (ts.isExportAssignment(s)) return [[DEFAULT, s.expression]];

            if (!isExported(s)) return [];

            if (ts.isVariableStatement(s))
                return s.declarationList.declarations.flatMap(({ name }) =>
                    ts.isIdentifier(name) ? [[name.text, name.text]] : []
                );

            if (!ts.isFunctionDeclaration(s) && !ts.isClassDeclaration(s))
                return [];

            const local = s.name?.text ?? DEFAULT;

            const isDefault = ts
                .getModifiers(s)
                ?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword);

            return [[isDefault ? DEFAULT : local, local]];
        });
    }

    private exportList({
        isTypeOnly,
        exportClause,
        moduleSpecifier: from,
    }: ts.ExportDeclaration): Exported[] {
        if (isTypeOnly) return [];

        const target =
            from && ts.isStringLiteral(from)
                ? resolveModule(this.file, from.text)
                : null;

        if (!exportClause || ts.isNamespaceExport(exportClause))
            return target
                ? [[exportClause?.name.text ?? '*', { module: target, name: '*' }]]
                : [];

        return exportClause.elements
            .filter((el) => !el.isTypeOnly)
            .map((el) => {
                const name = (el.propertyName ?? el.name).text;

                return [el.name.text, target ? { module: target, name } : name];
            });
    }
}
