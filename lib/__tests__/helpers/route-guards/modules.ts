import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

import { resolveSpec, ROOT } from '../static-graph';

export type Decl =
    | { kind: 'node'; node: ts.Node }
    | { kind: 'binding'; element: ts.BindingElement; init: ts.Expression }
    | { kind: 'import'; from: string; name: string }
    | { kind: 'namespace'; from: string };

export type Module = {
    file: string;
    decls: Map<string, Decl>;
    exports: Map<string, { from?: string; name: string }>;
    stars: string[];
};

const isExported = (node: ts.Node) =>
    ts.canHaveModifiers(node) &&
    !!ts
        .getModifiers(node)
        ?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);

function readImport(node: ts.ImportDeclaration, add: AddDecl) {
    const from = (node.moduleSpecifier as ts.StringLiteral).text;

    const clause = node.importClause;

    if (!clause || clause.isTypeOnly) return;

    if (clause.name)
        add(clause.name.text, { kind: 'import', from, name: 'default' });

    const named = clause.namedBindings;

    if (!named) return;

    if (ts.isNamespaceImport(named)) {
        add(named.name.text, { kind: 'namespace', from });

        return;
    }

    for (const el of named.elements)
        if (!el.isTypeOnly)
            add(el.name.text, {
                kind: 'import',
                from,
                name: (el.propertyName ?? el.name).text,
            });
}

type AddDecl = (name: string, decl: Decl) => void;

function readVariables(node: ts.VariableStatement, add: AddDecl) {
    for (const d of node.declarationList.declarations) {
        if (!d.initializer) continue;

        if (ts.isIdentifier(d.name))
            add(d.name.text, { kind: 'node', node: d.initializer });
        else if (ts.isObjectBindingPattern(d.name))
            for (const element of d.name.elements)
                if (ts.isIdentifier(element.name))
                    add(element.name.text, {
                        kind: 'binding',
                        element,
                        init: d.initializer,
                    });
    }
}

function readExport(node: ts.ExportDeclaration, mod: Module) {
    if (node.isTypeOnly) return;

    const from = node.moduleSpecifier
        ? (node.moduleSpecifier as ts.StringLiteral).text
        : undefined;

    if (!node.exportClause) {
        if (from) mod.stars.push(from);

        return;
    }

    if (ts.isNamedExports(node.exportClause))
        for (const el of node.exportClause.elements)
            if (!el.isTypeOnly)
                mod.exports.set(el.name.text, {
                    from,
                    name: (el.propertyName ?? el.name).text,
                });
}

export function parseModule(file: string, source: string): Module {
    const sf = ts.createSourceFile(
        file,
        source,
        ts.ScriptTarget.Latest,
        true,
        file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
    );

    const mod: Module = {
        file,
        decls: new Map(),
        exports: new Map(),
        stars: [],
    };

    for (const node of sf.statements) {
        const exported = isExported(node);

        const add: AddDecl = (name, decl) => {
            mod.decls.set(name, decl);

            if (exported) mod.exports.set(name, { name });
        };

        if (ts.isImportDeclaration(node)) readImport(node, add);
        else if (ts.isExportDeclaration(node)) readExport(node, mod);
        else if (ts.isVariableStatement(node)) readVariables(node, add);
        else if (ts.isFunctionDeclaration(node) && node.name && node.body)
            add(node.name.text, { kind: 'node', node });
    }

    return mod;
}

export type Found = { mod: Module; name: string; decl: Decl };

/** Modules by file, parsed once; names are followed through imports, re-exports and `export *`. */
export class Modules {
    private readonly parsed = new Map<string, Module | null>();

    private readonly specs = new Map<string, string | null>();

    /** A file that is not on disk: what the rules say of a route nobody wrote yet */
    define(file: string, source: string): Module {
        const mod = parseModule(file, source);

        this.parsed.set(file, mod);

        return mod;
    }

    get(file: string): Module | null {
        const known = this.parsed.get(file);

        if (known !== undefined) return known;

        const full = path.join(ROOT, file);

        const mod = fs.existsSync(full)
            ? parseModule(file, fs.readFileSync(full, 'utf8'))
            : null;

        this.parsed.set(file, mod);

        return mod;
    }

    resolve(from: Module, spec: string): Module | null {
        if (!spec.startsWith('@/') && !spec.startsWith('.')) return null;

        const key = spec.startsWith('@/')
            ? spec
            : `${path.dirname(from.file)}|${spec}`;

        let file = this.specs.get(key);

        if (file === undefined) {
            const full = resolveSpec(path.join(ROOT, from.file), spec);

            file =
                full && /\.tsx?$/.test(full) ? path.relative(ROOT, full) : null;

            this.specs.set(key, file);
        }

        return file ? this.get(file) : null;
    }

    exported(
        mod: Module,
        name: string,
        seen = new Set<string>()
    ): Found | null {
        if (seen.has(mod.file)) return null;

        seen.add(mod.file);

        const own = mod.exports.get(name);

        if (own?.from) {
            const next = this.resolve(mod, own.from);

            return next && this.exported(next, own.name, seen);
        }

        if (own) return this.declared(mod, own.name);

        for (const star of mod.stars) {
            const next = this.resolve(mod, star);

            const found = next && this.exported(next, name, seen);

            if (found) return found;
        }

        return null;
    }

    /** A name as the module sees it: its own declaration, or the one behind the import. */
    declared(mod: Module, name: string): Found | null {
        const decl = mod.decls.get(name);

        if (!decl) return null;

        if (decl.kind !== 'import') return { mod, name, decl };

        const next = this.resolve(mod, decl.from);

        return next && this.exported(next, decl.name);
    }
}
