import ts from 'typescript';

import { type FunctionNode, unwrap } from './ast';
import { Interest } from './interest';
import {
    BATTLE_GUARD,
    GUARDS,
    LIMITS_OF,
    mutationOf,
    OWNER_CHECKS,
    PLAN_CHECKS,
    SESSION_SOURCES,
    stronger,
    weaker,
} from './levels';
import { type Module, Modules } from './modules';
import { isDenial, Refusals } from './refusals';
import { type Env, Evaluator, UNKNOWN, type Value } from './values';

type Fn = { node: FunctionNode; env: Env };

/** What a request meets on its way: the level every answer has behind it, the plan checks, the rows it may create. */
export type Guarded = {
    level: string;
    plan: Set<string>;
    creates: Set<string>;
};

const CREATES = new Set([
    'create',
    'createMany',
    'createManyAndReturn',
    'upsert',
]);

const RUNNERS = /\.(\$transaction|run)$/;

const isLimitedCreate = (node: ts.Node, models: ReadonlySet<string>) =>
    ts.isCallExpression(node) &&
    ts.isPropertyAccessExpression(node.expression) &&
    CREATES.has(node.expression.name.text) &&
    ts.isPropertyAccessExpression(node.expression.expression) &&
    models.has(node.expression.expression.name.text)
        ? node.expression.expression.name.text
        : null;

type Path = { level: string; exits: string[]; ended: boolean };

export class Walker {
    readonly modules = new Modules();

    readonly ev = new Evaluator(this.modules, SESSION_SOURCES);

    private readonly reads = new Refusals(this.ev);

    private readonly interest: Interest;

    private readonly owners: Interest;

    private seen: Guarded = {
        level: 'public',
        plan: new Set(),
        creates: new Set(),
    };

    private readonly active: ts.Node[] = [];

    /** `limited`: the tables whose rows a plan limits */
    constructor(private readonly limited: ReadonlySet<string>) {
        this.interest = new Interest(
            this.modules,
            (key) =>
                key in GUARDS ||
                key in PLAN_CHECKS ||
                key === LIMITS_OF ||
                SESSION_SOURCES.has(key),
            (node) =>
                isDenial(node) || isLimitedCreate(node, limited) !== null
        );

        this.owners = new Interest(
            this.modules,
            (key) => OWNER_CHECKS.has(key),
            () => false
        );
    }

    /** `names` are the path parameters of the route. */
    handler(fn: Value, names: readonly string[] = []): Guarded {
        this.seen = { level: 'public', plan: new Set(), creates: new Set() };

        const context: Value = { k: 'context', params: { k: 'params', names } };

        const level =
            fn.k === 'fn'
                ? this.run(fn, [() => UNKNOWN, () => context])
                : 'public';

        return { ...this.seen, level };
    }

    /** Whether the declaration around the node can reach something the walk looks for. */
    private matters(
        at: ts.Node,
        mod: Module,
        interest = this.interest
    ): boolean {
        let node = at;

        while (node.parent && !ts.isSourceFile(node.parent)) node = node.parent;

        if (ts.isFunctionDeclaration(node) && node.name)
            return interest.has(mod, node.name.text);

        return (
            !ts.isVariableStatement(node) ||
            node.declarationList.declarations.some(
                (d) =>
                    ts.isIdentifier(d.name) &&
                    interest.has(mod, d.name.text)
            )
        );
    }

    private carries(v: Value): boolean {
        return (
            (v.k === 'fn' || v.k === 'obj') && this.matters(v.node, v.env.mod)
        );
    }

    /** The function itself, what it was given, or what it was made with (an operation, a resource, a callback). */
    private follows(fn: Fn, args: (() => Value)[]): boolean {
        if (
            this.carries({ k: 'fn', ...fn }) ||
            args.some((a) => this.carries(a()))
        )
            return true;

        for (let e: Env | undefined = fn.env; e; e = e.up)
            for (const thunk of e.vars.values())
                if (this.carries(thunk())) return true;

        return false;
    }

    /** The level every successful answer of the function has behind it. */
    private run(fn: Fn, args: (() => Value)[]): string {
        if (this.active.includes(fn.node) || this.active.length > 40)
            return 'public';

        this.active.push(fn.node);

        const env = this.ev.enter(fn, args);

        const { body } = fn.node;

        let level: string;

        if (ts.isBlock(body)) {
            const path: Path = { level: 'public', exits: [], ended: false };

            this.block(body.statements, path, env);

            if (!path.ended) path.exits.push(path.level);

            level = path.exits.length ? path.exits.reduce(weaker) : path.level;
        } else level = this.expr(body as ts.Expression, env);

        this.active.pop();

        return level;
    }

    private block(list: readonly ts.Statement[], path: Path, env: Env) {
        for (const s of list) this.statement(s, path, env);
    }

    /** A part that may not run: its answers count, its checks do not. */
    private maybe(s: ts.Statement | undefined, path: Path, env: Env): Path {
        const inner: Path = {
            level: path.level,
            exits: path.exits,
            ended: false,
        };

        if (s) this.statement(s, inner, env);

        return inner;
    }

    private statement(s: ts.Statement, path: Path, env: Env): void {
        if (ts.isBlock(s)) this.block(s.statements, path, env);
        else if (ts.isIfStatement(s)) this.condition(s, path, env);
        else if (ts.isReturnStatement(s)) {
            const level = s.expression
                ? this.expr(s.expression, env)
                : 'public';

            if (
                !path.ended &&
                !(s.expression && this.reads.refuses(s.expression, env))
            )
                path.exits.push(stronger(path.level, level));

            path.ended = true;
        } else if (ts.isThrowStatement(s)) {
            this.expr(s.expression, env);
            path.ended = true;
        } else if (ts.isTryStatement(s)) {
            this.block(s.tryBlock.statements, path, env);

            if (s.catchClause) this.aside(s.catchClause.block, env);

            if (s.finallyBlock) this.aside(s.finallyBlock, env);
        } else if (ts.isSwitchStatement(s)) this.choice(s, path, env);
        else if (ts.isExpressionStatement(s)) {
            const level = this.expr(s.expression, env);

            if (!this.reads.ignoresAnswer(s.expression, env))
                path.level = stronger(path.level, level);
        } else if (ts.isVariableStatement(s))
            for (const d of s.declarationList.declarations) {
                if (d.initializer)
                    path.level = stronger(
                        path.level,
                        this.expr(d.initializer, env)
                    );
            }
        else if (!ts.isFunctionDeclaration(s))
            ts.forEachChild(s, (child) => this.loose(child, path, env));
    }

    /** Whatever is inside a loop may not run. */
    private loose(node: ts.Node, path: Path, env: Env) {
        if (ts.isStatement(node)) this.maybe(node, path, env);
        else if (ts.isExpression(node)) this.expr(node, env);
    }

    private choice(s: ts.SwitchStatement, path: Path, env: Env) {
        path.level = stronger(path.level, this.expr(s.expression, env));

        const on = this.ev.value(s.expression, env);

        const { clauses } = s.caseBlock;

        const taken = clauses.findIndex((c) => {
            if (on.k !== 'lit' || !ts.isCaseClause(c)) return false;

            const v = this.ev.value(c.expression, env);

            return v.k === 'lit' && v.v === on.v;
        });

        for (const clause of clauses.slice(Math.max(taken, 0))) {
            const inner: Path = { ...path, ended: false };

            for (const inside of clause.statements)
                if (!inner.ended) this.statement(inside, inner, env);

            const leaves = clause.statements.some(ts.isBreakStatement);

            if (taken >= 0 && (inner.ended || leaves)) break;
        }
    }

    private aside(s: ts.Statement, env: Env) {
        this.statement(s, { level: 'public', exits: [], ended: false }, env);
    }

    private condition(s: ts.IfStatement, path: Path, env: Env) {
        path.level = stronger(path.level, this.expr(s.expression, env));

        const truth = this.ev.truth(s.expression, env);

        if (truth !== null) {
            const taken = truth ? s.thenStatement : s.elseStatement;

            if (taken) this.statement(taken, path, env);

            return;
        }

        const before = path.exits.length;

        const then = this.maybe(s.thenStatement, path, env);

        const refused = then.ended && path.exits.length === before;

        const otherwise = this.maybe(s.elseStatement, path, env);

        const passed = refused
            ? this.reads.denied(s.expression, env)
            : 'public';

        path.level = stronger(
            path.level,
            stronger(
                passed,
                then.ended
                    ? otherwise.level
                    : otherwise.ended
                      ? then.level
                      : weaker(then.level, otherwise.level)
            )
        );

        path.ended = then.ended && otherwise.ended;
    }

    private expr(raw: ts.Node, env: Env): string {
        const e = ts.isExpression(raw) ? unwrap(raw) : raw;

        if (ts.isFunctionLike(e) || ts.isTypeNode(e)) return 'public';

        if (ts.isConditionalExpression(e)) {
            const before = this.expr(e.condition, env);

            const truth = this.ev.truth(e.condition, env);

            if (truth !== null)
                return stronger(
                    before,
                    this.expr(truth ? e.whenTrue : e.whenFalse, env)
                );

            const taken = this.expr(e.whenTrue, env);

            const otherwise = this.expr(e.whenFalse, env);

            // `x instanceof NextResponse ? x : run()` hands on a refusal: only the other side answers
            const passed = this.reads.handsOn(e.whenTrue)
                ? otherwise
                : this.reads.handsOn(e.whenFalse)
                  ? taken
                  : null;

            return stronger(
                before,
                passed === null
                    ? weaker(taken, otherwise)
                    : stronger(passed, this.reads.denied(e.condition, env))
            );
        }

        if (ts.isBinaryExpression(e)) return this.either(e, env);

        if (ts.isCallExpression(e)) return this.call(e, env);

        let level = 'public';

        ts.forEachChild(e, (child) => {
            level = stronger(level, this.expr(child, env));
        });

        return level;
    }

    private either(e: ts.BinaryExpression, env: Env): string {
        const left = this.expr(e.left, env);

        const right = this.expr(e.right, env);

        const lazy = [
            ts.SyntaxKind.AmpersandAmpersandToken,
            ts.SyntaxKind.BarBarToken,
            ts.SyntaxKind.QuestionQuestionToken,
        ].includes(e.operatorToken.kind);

        if (!lazy) return stronger(left, right);

        const value = this.ev.value(e.left, env);

        const absent = value.k === 'lit' && value.v === undefined;

        return absent ? stronger(left, right) : left;
    }

    private call(e: ts.CallExpression, env: Env): string {
        let level = this.expr(e.expression, env);

        for (const arg of e.arguments)
            level = stronger(level, this.expr(arg, env));

        const model = isLimitedCreate(e, this.limited);

        if (model) this.seen.creates.add(model);

        const fn = this.ev.value(e.expression, env);

        if (fn.k !== 'fn') {
            const runs = RUNNERS.test(e.expression.getText());

            for (const arg of e.arguments) {
                const inside = this.callback(arg, env);

                if (runs) level = stronger(level, inside);
            }

            return level;
        }

        const key = this.ev.keyOf(fn);

        const args = this.ev.args(e, env);

        if (key in PLAN_CHECKS) this.seen.plan.add(PLAN_CHECKS[key](args));

        if (key === LIMITS_OF) this.readsLimit(e);

        if (key === BATTLE_GUARD) this.insideMutation(args);

        if (key in GUARDS) return stronger(level, GUARDS[key](args, this.ev));

        return this.follows(fn, args)
            ? stronger(level, this.run(fn, args))
            : level;
    }

    /** The level of a battle operation is its `access`; whether the mutation can reach a check of the actor is read off the references, a walk of the engine would not end */
    private insideMutation(args: (() => Value)[]) {
        const mutate = mutationOf(args, this.ev);

        if (mutate && this.checksActor(mutate))
            this.seen.plan.add('checks actor');
    }

    checksActor(mutate: Value): boolean {
        return (
            mutate.k === 'fn' &&
            this.matters(mutate.node, mutate.env.mod, this.owners)
        );
    }

    /** A function given to a library: a transaction or an async context runs it, `map` and the like may not. */
    private callback(arg: ts.Expression, env: Env): string {
        const v = this.ev.value(arg, env);

        return v.k === 'fn' && this.follows(v, []) ? this.run(v, []) : 'public';
    }

    private readsLimit(e: ts.CallExpression) {
        const { parent } = e;

        if (ts.isPropertyAccessExpression(parent))
            this.seen.plan.add(`limit ${parent.name.text}`);
    }
}
