import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = process.cwd();

const DIRS = ['app', 'components', 'lib', 'systems'];

const MENTIONS = /\bTranslator\b|\b(?:use|get)Trans(?:lator|lations)\b/;

const FACTORIES = new Set([
    'useTranslator',
    'useTranslations',
    'getTranslator',
    'getTranslations',
]);

export interface KeyUse {
    /** null: the callers pass `t` in a way the scan cannot follow */
    ns: string | null;
    /** `*` stands for an expression of a template */
    key: string;
    at: string;
    /** The helper that received `t`, absent when `t` was created in place */
    helper?: string;
}

/** A function that takes a `t`: `slot` is the index of the argument or `{name}` of the prop */
interface Param {
    fn: string;
    file: string;
    slot: string;
}

type Binding = { ns: string } | { param: Param } | null;

const walk = (dir: string): string[] =>
    fs
        .readdirSync(path.join(ROOT, dir), { withFileTypes: true })
        .flatMap((e) => {
            const rel = `${dir}/${e.name}`;

            if (e.isDirectory())
                return ['__tests__', 'test', 'node_modules'].includes(e.name)
                    ? []
                    : walk(rel);

            return /\.tsx?$/.test(e.name) ? [rel] : [];
        });

const paramId = (p: Param) => `${p.file}#${p.fn}#${p.slot}`;

const isTranslator = (type: ts.TypeNode | undefined, src: ts.SourceFile) =>
    !!type &&
    /^(?:Translator|ReturnType<typeof use(?:Translator|Translations)\b[^]*>)$/.test(
        type.getText(src)
    );

function functionName(fn: ts.SignatureDeclaration): string | undefined {
    if (fn.name && ts.isIdentifier(fn.name)) return fn.name.text;

    return ts.isVariableDeclaration(fn.parent) &&
        ts.isIdentifier(fn.parent.name)
        ? fn.parent.name.text
        : undefined;
}

function propsMembers(
    type: ts.TypeNode | undefined,
    src: ts.SourceFile
): readonly ts.TypeElement[] {
    if (!type) return [];

    if (ts.isTypeLiteralNode(type)) return type.members;

    if (!ts.isTypeReferenceNode(type)) return [];

    const name = type.typeName.getText(src);

    for (const s of src.statements) {
        if (ts.isInterfaceDeclaration(s) && s.name.text === name)
            return s.members;

        if (ts.isTypeAliasDeclaration(s) && s.name.text === name)
            return propsMembers(s.type, src);
    }

    return [];
}

function paramBinding(
    fn: ts.SignatureDeclaration,
    name: string,
    src: ts.SourceFile
): Binding | undefined {
    for (const [i, p] of fn.parameters.entries()) {
        const param = (slot: string): Binding => {
            const owner = functionName(fn);

            return owner
                ? { param: { fn: owner, file: src.fileName, slot } }
                : null;
        };

        if (ts.isIdentifier(p.name)) {
            if (p.name.text !== name) continue;

            return isTranslator(p.type, src) ? param(String(i)) : null;
        }

        const element = p.name.elements.find(
            (e) =>
                ts.isBindingElement(e) &&
                ts.isIdentifier(e.name) &&
                e.name.text === name
        );

        if (!element || !ts.isBindingElement(element)) continue;

        const prop = (element.propertyName ?? element.name).getText(src);

        const member = propsMembers(p.type, src).find(
            (m) => m.name?.getText(src) === prop
        );

        return member &&
            ts.isPropertySignature(member) &&
            isTranslator(member.type, src)
            ? param(`{${prop}}`)
            : null;
    }

    return undefined;
}

function unwrap(init: ts.Expression | undefined): ts.Expression | undefined {
    let e = init;

    while (
        e &&
        (ts.isAwaitExpression(e) ||
            ts.isAsExpression(e) ||
            ts.isParenthesizedExpression(e))
    )
        e = e.expression;

    return e;
}

function factoryNamespace(
    init: ts.Expression | undefined,
    src: ts.SourceFile
): Binding {
    const call = unwrap(init);

    if (!call || !ts.isCallExpression(call)) return null;

    const name = call.expression.getText(src);

    if (!FACTORIES.has(name)) return null;

    const arg = call.arguments[name === 'getTranslator' ? 1 : 0];

    if (!arg) return { ns: '' };

    return ts.isStringLiteralLike(arg) ? { ns: arg.text } : null;
}

/** `undefined`: the declaration is of other names */
function declaredBinding(
    d: ts.VariableDeclaration,
    name: string,
    src: ts.SourceFile
): Binding | undefined {
    if (ts.isIdentifier(d.name))
        return d.name.text === name
            ? factoryNamespace(d.initializer, src)
            : undefined;

    const index = d.name.elements.findIndex(
        (e) =>
            ts.isBindingElement(e) &&
            ts.isIdentifier(e.name) &&
            e.name.text === name
    );

    if (index < 0) return undefined;

    const all = unwrap(d.initializer);

    return ts.isArrayBindingPattern(d.name) &&
        all &&
        ts.isCallExpression(all) &&
        all.expression.getText(src) === 'Promise.all' &&
        ts.isArrayLiteralExpression(all.arguments[0])
        ? factoryNamespace(all.arguments[0].elements[index], src)
        : null;
}

function bindingOf(id: ts.Identifier, src: ts.SourceFile): Binding {
    for (let n: ts.Node | undefined = id.parent; n; n = n.parent) {
        if (ts.isFunctionLike(n)) {
            const own = paramBinding(n, id.text, src);

            if (own !== undefined) return own;
        }

        if (!ts.isBlock(n) && !ts.isSourceFile(n)) continue;

        for (const s of n.statements) {
            if (!ts.isVariableStatement(s)) continue;

            for (const d of s.declarationList.declarations) {
                const own = declaredBinding(d, id.text, src);

                if (own !== undefined) return own;
            }
        }
    }

    return null;
}

function literalKeys(arg: ts.Expression | undefined): string[] {
    if (!arg) return [];

    if (ts.isStringLiteralLike(arg)) return [arg.text];

    if (ts.isParenthesizedExpression(arg) || ts.isAsExpression(arg))
        return literalKeys(arg.expression);

    if (ts.isTemplateExpression(arg)) {
        const key = [
            arg.head.text,
            ...arg.templateSpans.map((s) => s.literal.text),
        ].join('*');

        return /[^*.]/.test(key) ? [key] : [];
    }

    return ts.isConditionalExpression(arg)
        ? [...literalKeys(arg.whenTrue), ...literalKeys(arg.whenFalse)]
        : [];
}

const isTranslateCallee = (callee: ts.Expression): ts.Identifier | null => {
    if (ts.isIdentifier(callee)) return callee;

    return ts.isPropertyAccessExpression(callee) &&
        ts.isIdentifier(callee.expression) &&
        ['rich', 'markup', 'raw'].includes(callee.name.text)
        ? callee.expression
        : null;
};

/** Local name -> exported name of the named imports */
function importedFrom(src: ts.SourceFile): Map<string, string> {
    const out = new Map<string, string>();

    for (const s of src.statements) {
        if (!ts.isImportDeclaration(s)) continue;

        const named = s.importClause?.namedBindings;

        if (!named || !ts.isNamedImports(named)) continue;

        for (const e of named.elements)
            out.set(e.name.text, (e.propertyName ?? e.name).text);
    }

    return out;
}

interface Scan {
    /** Literal keys read through a `t` that a helper received */
    reads: { param: Param; key: string; at: string }[];
    direct: KeyUse[];
    /** What callers pass for a parameter; `file` is set for a function of the same file */
    passes: { fn: string; file?: string; slot: string; from: Binding }[];
}

function scanFile(file: string, text: string, scan: Scan) {
    const src = ts.createSourceFile(
        file,
        text,
        ts.ScriptTarget.Latest,
        true,
        file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
    );

    const imports = importedFrom(src);

    const pass = (callee: string, slot: string, value: ts.Expression) => {
        if (!ts.isIdentifier(value)) return;

        const from = bindingOf(value, src);

        if (!from) return;

        const original = imports.get(callee);

        scan.passes.push(
            original
                ? { fn: original, slot, from }
                : { fn: callee, file, slot, from }
        );
    };

    const visit = (n: ts.Node) => {
        if (ts.isCallExpression(n)) {
            const t = isTranslateCallee(n.expression);

            const keys = t ? literalKeys(n.arguments[0]) : [];

            const from = t && keys.length ? bindingOf(t, src) : null;

            const at = `${file}:${src.getLineAndCharacterOfPosition(n.getStart(src)).line + 1}`;

            for (const key of from ? keys : [])
                if (from && 'ns' in from)
                    scan.direct.push({ ns: from.ns, key, at });
                else if (from) scan.reads.push({ param: from.param, key, at });

            if (ts.isIdentifier(n.expression))
                for (const [i, arg] of n.arguments.entries()) {
                    pass(n.expression.text, String(i), arg);

                    if (ts.isObjectLiteralExpression(arg))
                        for (const p of arg.properties)
                            if (ts.isShorthandPropertyAssignment(p))
                                pass(
                                    n.expression.text,
                                    `{${p.name.text}}`,
                                    p.name
                                );
                            else if (ts.isPropertyAssignment(p))
                                pass(
                                    n.expression.text,
                                    `{${p.name.getText(src)}}`,
                                    p.initializer
                                );
                }
        }

        if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n))
            for (const a of n.attributes.properties)
                if (
                    ts.isJsxAttribute(a) &&
                    a.initializer &&
                    ts.isJsxExpression(a.initializer) &&
                    a.initializer.expression
                )
                    pass(
                        n.tagName.getText(src),
                        `{${a.name.getText(src)}}`,
                        a.initializer.expression
                    );

        ts.forEachChild(n, visit);
    };

    visit(src);
}

/** Namespaces that reach every helper parameter, through any number of helpers */
function namespacesOf(scan: Scan): Map<string, Set<string>> {
    const params = new Map<string, Param>();

    for (const { param } of scan.reads) params.set(paramId(param), param);

    for (const { from } of scan.passes)
        if (from && 'param' in from) params.set(paramId(from.param), from.param);

    const bySlot = new Map<string, Param[]>();

    for (const p of params.values()) {
        const k = `${p.fn}#${p.slot}`;

        bySlot.set(k, [...(bySlot.get(k) ?? []), p]);
    }

    const edges = scan.passes.flatMap(({ fn, file, slot, from }) => {
        const all = bySlot.get(`${fn}#${slot}`) ?? [];

        const targets = file
            ? all.filter((p) => p.file === file)
            : all.length === 1
              ? all
              : [];

        return targets.map((to) => ({ to: paramId(to), from }));
    });

    const out = new Map<string, Set<string>>();

    for (let changed = true; changed; ) {
        changed = false;

        for (const { to, from } of edges) {
            if (!from) continue;

            const set = out.get(to) ?? new Set<string>();

            const before = set.size;

            for (const ns of 'ns' in from
                ? [from.ns]
                : (out.get(paramId(from.param)) ?? []))
                set.add(ns);

            out.set(to, set);
            changed ||= set.size > before;
        }
    }

    return out;
}

export function collectKeyUses(
    sources: Iterable<readonly [file: string, text: string]>
): KeyUse[] {
    const scan: Scan = { reads: [], direct: [], passes: [] };

    for (const [file, text] of sources) scanFile(file, text, scan);

    const reach = namespacesOf(scan);

    return [
        ...scan.direct,
        ...scan.reads.flatMap(({ param, key, at }) =>
            [...(reach.get(paramId(param)) ?? [null])].map((ns) => ({
                ns,
                key,
                at,
                helper: param.fn,
            }))
        ),
    ];
}

export function* repoSources(): Generator<readonly [string, string]> {
    for (const file of DIRS.flatMap(walk)) {
        const text = fs.readFileSync(path.join(ROOT, file), 'utf8');

        if (MENTIONS.test(text)) yield [file, text];
    }
}
