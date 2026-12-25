import ts from 'typescript';

import { type FunctionNode, isBodied, nameOf, returnsOf, unwrap } from './ast';
import type { Decl, Module, Modules } from './modules';

export type Value =
    | { k: 'lit'; v: string | number | boolean | null | undefined }
    | { k: 'fn'; node: FunctionNode; env: Env }
    | { k: 'obj'; node: ts.ObjectLiteralExpression; env: Env }
    /** `Object.fromEntries(keys.map(...))`: a key is read by running the callback on it, with its value in `source` */
    | { k: 'mapped'; each: { node: FunctionNode; env: Env }; source: Value }
    /** The path parameters of the route: these names and no others */
    | { k: 'params'; names: readonly string[] }
    | { k: 'context'; params: Value }
    | { k: 'module'; mod: Module }
    | { k: 'merged'; of: Value[] }
    /** What a session reader returned: nobody is signed in when it is empty */
    | { k: 'session' }
    | { k: '?' };

export type Thunk = () => Value;

export type Env = {
    mod: Module;
    vars: Map<string, Thunk>;
    /** The expressions behind the `const`s of the body */
    inits?: Map<string, ts.Expression>;
    up?: Env;
};

export const UNKNOWN: Value = { k: '?' };

const lit = (v: string | number | boolean | null | undefined): Value => ({
    k: 'lit',
    v,
});

const UNDEFINED = lit(undefined);

const lazy = (make: Thunk): Thunk => {
    let value: Value | undefined;

    return () => {
        if (value) return value;

        value = UNKNOWN;
        value = make();

        return value;
    };
};

/** Follows values through the code without running it: arguments, defaults, object literals, factories, `import()`. */
export class Evaluator {
    constructor(
        readonly modules: Modules,
        private readonly sessionSources: ReadonlySet<string>
    ) {}

    /** What a function that asks the registry of the modules returns: its parts are only known to who reads `systems/`. */
    readonly answers = new Map<string, Value>();

    private depth = 0;

    keyOf(fn: { node: FunctionNode; env: Env }) {
        return `${fn.env.mod.file}#${nameOf(fn.node)}`;
    }

    decl(mod: Module, decl: Decl): Value {
        const env: Env = { mod, vars: new Map() };

        if (decl.kind === 'node')
            return isBodied(decl.node)
                ? { k: 'fn', node: decl.node, env }
                : this.value(decl.node as ts.Expression, env);

        if (decl.kind === 'binding')
            return this.bound(decl.element, this.value(decl.init, env), env);

        if (decl.kind === 'namespace') {
            const next = this.modules.resolve(mod, decl.from);

            return next ? { k: 'module', mod: next } : UNKNOWN;
        }

        return UNKNOWN;
    }

    name(name: string, env: Env): Value {
        if (name === 'undefined') return UNDEFINED;

        for (let e: Env | undefined = env; e; e = e.up) {
            const thunk = e.vars.get(name);

            if (thunk) return thunk();
        }

        const found = this.modules.declared(env.mod, name);

        return found ? this.decl(found.mod, found.decl) : UNKNOWN;
    }

    prop(target: Value, name: string): Value {
        if (target.k === 'mapped') return this.mapped(target, name);

        if (target.k === 'merged') {
            const found = target.of
                .map((part) => this.prop(part, name))
                .filter((v) => v.k !== 'lit' || v.v !== undefined);

            return found.find((v) => v.k !== '?') ?? found[0] ?? UNDEFINED;
        }

        if (target.k === 'context')
            return name === 'params' ? target.params : UNDEFINED;

        if (target.k === 'params')
            return target.names.includes(name) ? UNKNOWN : UNDEFINED;

        if (target.k === 'session') return target;

        if (target.k === 'module') {
            const found = this.modules.exported(target.mod, name);

            return found ? this.decl(found.mod, found.decl) : UNKNOWN;
        }

        if (target.k !== 'obj') return UNKNOWN;

        const { node, env } = target;

        let blurred = false;

        for (const p of [...node.properties].reverse()) {
            if (ts.isSpreadAssignment(p)) {
                const inner = this.value(p.expression, env);

                const value =
                    inner.k === 'lit' ? UNDEFINED : this.prop(inner, name);

                if (value.k === '?') blurred = true;
                else if (value.k !== 'lit' || value.v !== undefined)
                    return value;

                continue;
            }

            if (p.name && ts.isComputedPropertyName(p.name)) {
                blurred = true;
                continue;
            }

            const key =
                p.name &&
                (ts.isIdentifier(p.name) || ts.isStringLiteralLike(p.name))
                    ? p.name.text
                    : undefined;

            if (key !== name) continue;

            if (ts.isShorthandPropertyAssignment(p))
                return this.name(name, env);

            if (ts.isPropertyAssignment(p))
                return this.value(p.initializer, env);

            if (isBodied(p)) return { k: 'fn', node: p, env };
        }

        return blurred ? UNKNOWN : UNDEFINED;
    }

    /** The keys an object literal is known to have, those of its spreads included. */
    keys(target: Value): string[] {
        if (target.k !== 'obj') return [];

        return target.node.properties.flatMap((p) => {
            if (ts.isSpreadAssignment(p))
                return this.keys(this.value(p.expression, target.env));

            return p.name &&
                (ts.isIdentifier(p.name) || ts.isStringLiteralLike(p.name))
                ? [p.name.text]
                : [];
        });
    }

    private bound(el: ts.BindingElement, from: Value, env: Env): Value {
        // the rest of an object is read as the object: more keys than it has, never fewer
        if (el.dotDotDotToken) return from;

        const key = (el.propertyName ?? el.name).getText();

        const value = this.prop(from, key);

        return el.initializer && value.k === 'lit' && value.v === undefined
            ? this.value(el.initializer, env)
            : value;
    }

    bind(name: ts.BindingName, value: Thunk, env: Env) {
        if (ts.isIdentifier(name)) {
            env.vars.set(name.text, lazy(value));

            return;
        }

        if (ts.isArrayBindingPattern(name)) {
            for (const el of name.elements)
                if (ts.isBindingElement(el))
                    this.bind(el.name, () => UNKNOWN, env);

            return;
        }

        for (const el of name.elements)
            this.bind(el.name, () => this.bound(el, value(), env), env);
    }

    /** The scope of one call: parameters with their arguments, then the `const`s of the body. */
    enter(fn: { node: FunctionNode; env: Env }, args: Thunk[]): Env {
        const inits = new Map<string, ts.Expression>();

        const env: Env = {
            mod: fn.env.mod,
            vars: new Map(),
            inits,
            up: fn.env,
        };

        fn.node.parameters.forEach((p, i) => {
            const given = args[i] ?? (() => UNDEFINED);

            const { initializer } = p;

            this.bind(
                p.name,
                initializer
                    ? () => {
                          const v = given();

                          return v.k === 'lit' && v.v === undefined
                              ? this.value(initializer, env)
                              : v;
                      }
                    : given,
                env
            );
        });

        const visit = (node: ts.Node): void => {
            if (isBodied(node)) {
                if (ts.isFunctionDeclaration(node) && node.name)
                    env.vars.set(node.name.text, () => ({
                        k: 'fn',
                        node,
                        env,
                    }));

                return;
            }

            if (ts.isVariableDeclaration(node)) {
                const { initializer } = node;

                const fixed =
                    ts.isVariableDeclarationList(node.parent) &&
                    !!(node.parent.flags & ts.NodeFlags.Const);

                if (initializer && fixed && ts.isIdentifier(node.name))
                    inits.set(node.name.text, initializer);

                this.bind(
                    node.name,
                    initializer && fixed
                        ? () => this.value(initializer, env)
                        : () => UNKNOWN,
                    env
                );
            }

            ts.forEachChild(node, visit);
        };

        ts.forEachChild(fn.node.body, visit);

        return env;
    }

    args(call: ts.CallExpression, env: Env): Thunk[] {
        return call.arguments.map((a) =>
            ts.isSpreadElement(a)
                ? () => UNKNOWN
                : lazy(() => this.value(a, env))
        );
    }

    result(fn: { node: FunctionNode; env: Env }, args: Thunk[]): Value {
        const returned = returnsOf(fn.node);

        return returned.length === 1
            ? this.value(returned[0], this.enter(fn, args))
            : UNKNOWN;
    }

    private call(node: ts.CallExpression, env: Env): Value {
        if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
            const spec = node.arguments[0];

            const mod = ts.isStringLiteralLike(spec)
                ? this.modules.resolve(env.mod, spec.text)
                : null;

            return mod ? { k: 'module', mod } : UNKNOWN;
        }

        const callee = node.expression.getText();

        if (callee === 'Object.assign')
            return this.value(node.arguments[0], env);

        if (callee === 'Object.fromEntries') return this.entries(node, env);

        const fn = this.value(node.expression, env);

        if (fn.k !== 'fn')
            // cache(fn), and the like: a library wrapper around one function
            return node.arguments.length === 1 && fn.k === '?'
                ? this.wrapped(node, env)
                : UNKNOWN;

        const key = this.keyOf(fn);

        const answer = this.answers.get(key);

        if (answer) return answer;

        if (this.sessionSources.has(key)) return { k: 'session' };

        return this.result(fn, this.args(node, env));
    }

    private wrapped(node: ts.CallExpression, env: Env): Value {
        const [only] = node.arguments;

        return isBodied(only) && ts.isIdentifier(node.expression)
            ? this.value(only, env)
            : UNKNOWN;
    }

    private entries(node: ts.CallExpression, env: Env): Value {
        const list = unwrap(node.arguments[0]);

        if (!ts.isCallExpression(list) || !list.arguments[0]) return UNKNOWN;

        const each = this.value(list.arguments[0], env);

        const over = ts.isPropertyAccessExpression(list.expression)
            ? unwrap(list.expression.expression)
            : undefined;

        const source =
            over &&
            ts.isCallExpression(over) &&
            over.expression.getText() === 'Object.entries'
                ? this.value(over.arguments[0], env)
                : UNKNOWN;

        return each.k === 'fn' ? { k: 'mapped', each, source } : UNKNOWN;
    }

    private mapped(
        { each, source }: Extract<Value, { k: 'mapped' }>,
        name: string
    ): Value {
        const scope = this.enter(each, [() => lit(name)]);

        const param = each.node.parameters[0]?.name;

        if (param && ts.isArrayBindingPattern(param)) {
            const [key, value] = param.elements.map((el) =>
                ts.isBindingElement(el) ? el.name.getText() : ''
            );

            scope.vars.set(key, () => lit(name));
            scope.vars.set(value, () => this.prop(source, name));
        }

        const [pair] = returnsOf(each.node).map(unwrap);

        return pair && ts.isArrayLiteralExpression(pair) && pair.elements[1]
            ? this.value(pair.elements[1], scope)
            : UNKNOWN;
    }

    value(raw: ts.Expression, env: Env): Value {
        if (this.depth > 60) return UNKNOWN;

        this.depth++;

        try {
            return this.evaluate(unwrap(raw), env);
        } finally {
            this.depth--;
        }
    }

    private evaluate(e: ts.Expression, env: Env): Value {
        if (ts.isStringLiteralLike(e)) return lit(e.text);

        if (ts.isNumericLiteral(e)) return lit(Number(e.text));

        if (e.kind === ts.SyntaxKind.TrueKeyword) return lit(true);

        if (e.kind === ts.SyntaxKind.FalseKeyword) return lit(false);

        if (e.kind === ts.SyntaxKind.NullKeyword) return lit(null);

        if (ts.isIdentifier(e)) return this.name(e.text, env);

        if (isBodied(e)) return { k: 'fn', node: e, env };

        if (ts.isObjectLiteralExpression(e)) return { k: 'obj', node: e, env };

        if (ts.isPropertyAccessExpression(e))
            return e.expression.getText() === 'process.env'
                ? lit(`env:${e.name.text}`)
                : this.prop(this.value(e.expression, env), e.name.text);

        if (ts.isElementAccessExpression(e)) {
            const key = this.value(e.argumentExpression, env);

            const target = this.value(e.expression, env);

            return key.k === 'lit' && key.v !== undefined
                ? this.prop(target, String(key.v))
                : UNKNOWN;
        }

        if (ts.isCallExpression(e)) return this.call(e, env);

        if (ts.isPrefixUnaryExpression(e)) {
            const truth = this.truth(e.operand, env);

            return e.operator === ts.SyntaxKind.ExclamationToken &&
                truth !== null
                ? lit(!truth)
                : UNKNOWN;
        }

        if (ts.isConditionalExpression(e)) {
            const truth = this.truth(e.condition, env);

            return truth === null
                ? UNKNOWN
                : this.value(truth ? e.whenTrue : e.whenFalse, env);
        }

        return ts.isBinaryExpression(e) ? this.binary(e, env) : UNKNOWN;
    }

    private binary(e: ts.BinaryExpression, env: Env): Value {
        const op = e.operatorToken.kind;

        const left = this.value(e.left, env);

        if (op === ts.SyntaxKind.QuestionQuestionToken) {
            if (left.k === 'lit' && (left.v === undefined || left.v === null))
                return this.value(e.right, env);

            return left;
        }

        if (
            op === ts.SyntaxKind.AmpersandAmpersandToken ||
            op === ts.SyntaxKind.BarBarToken
        ) {
            const truth = truthOf(left);

            if (truth === null) return UNKNOWN;

            return truth === (op === ts.SyntaxKind.AmpersandAmpersandToken)
                ? this.value(e.right, env)
                : left;
        }

        const right = this.value(e.right, env);

        if (left.k !== 'lit' || right.k !== 'lit') return UNKNOWN;

        if (op === ts.SyntaxKind.EqualsEqualsEqualsToken)
            return lit(left.v === right.v);

        return op === ts.SyntaxKind.ExclamationEqualsEqualsToken
            ? lit(left.v !== right.v)
            : UNKNOWN;
    }

    truth(e: ts.Expression, env: Env): boolean | null {
        return truthOf(this.value(e, env));
    }
}

const truthOf = (v: Value): boolean | null => {
    if (v.k === 'lit')
        return typeof v.v === 'string' && v.v.startsWith('env:') ? null : !!v.v;

    return v.k === '?' || v.k === 'session' ? null : true;
};
