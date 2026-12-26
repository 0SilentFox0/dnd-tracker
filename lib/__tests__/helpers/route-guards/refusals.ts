import ts from 'typescript';

import { returnsOf, unwrap } from './ast';
import { GUARDS, stronger, THROWS, weaker } from './levels';
import type { Env, Evaluator } from './values';

const FLAGS: Record<string, string> = {
    isDM: 'dm',
    isMember: 'member',
    isOwner: 'owner',
};

const OWNER_FIELDS: Record<string, string> = {
    controlledBy: 'owner',
    dmUserId: 'campaign owner',
};

const REFUSALS =
    /^(errorResponse|apiErrorJson|rateLimitResponse|handleApiError|battleErrorResponse)$/;

/** What a declaration has when it can refuse a caller by hand. */
export const isDenial = (node: ts.Node) =>
    (ts.isPropertyAccessExpression(node) && node.name.text in FLAGS) ||
    (ts.isBinaryExpression(node) &&
        node.operatorToken.kind ===
            ts.SyntaxKind.ExclamationEqualsEqualsToken &&
        ts.isPropertyAccessExpression(node.left) &&
        node.left.name.text in OWNER_FIELDS);

const anyOf = (a: string, b: string) =>
    [a, b].sort().join() === 'dm,owner' ? 'owner or dm' : weaker(a, b);

/** Reads what a condition says of the caller, and whether an answer is a refusal. */
export class Refusals {
    constructor(private readonly ev: Evaluator) {}

    /** What is known of the caller when the condition did not hold. */
    denied(raw: ts.Expression, env: Env): string {
        const e = unwrap(raw);

        if (
            ts.isBinaryExpression(e) &&
            e.operatorToken.kind === ts.SyntaxKind.BarBarToken
        )
            return stronger(
                this.denied(e.left, env),
                this.denied(e.right, env)
            );

        if (ts.isBinaryExpression(e)) return this.differs(e, env);

        return ts.isPrefixUnaryExpression(e) &&
            e.operator === ts.SyntaxKind.ExclamationToken
            ? this.holds(e.operand, env)
            : 'public';
    }

    /** What is known of the caller when the flag, the session or the predicate is true. */
    private holds(raw: ts.Expression, env: Env): string {
        const e = unwrap(raw);

        const name = ts.isPropertyAccessExpression(e)
            ? e.name.text
            : ts.isIdentifier(e)
              ? e.text
              : '';

        if (name in FLAGS) return FLAGS[name];

        if (this.ev.value(e, env).k === 'session') return 'signed-in';

        if (ts.isBinaryExpression(e)) return this.holdsBoth(e, env);

        if (ts.isIdentifier(e)) {
            const behind = env.inits?.get(e.text);

            return behind ? this.holds(behind, env) : 'public';
        }

        if (!ts.isCallExpression(e)) return 'public';

        const fn = this.ev.value(e.expression, env);

        const [only, ...rest] = fn.k === 'fn' ? returnsOf(fn.node) : [];

        return fn.k === 'fn' &&
            only &&
            !rest.length &&
            !ts.isCallExpression(only)
            ? this.holds(only, this.ev.enter(fn, this.ev.args(e, env)))
            : 'public';
    }

    private holdsBoth(e: ts.BinaryExpression, env: Env): string {
        const left = this.holds(e.left, env);

        const right = this.holds(e.right, env);

        if (e.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken)
            return stronger(left, right);

        return e.operatorToken.kind === ts.SyntaxKind.BarBarToken
            ? anyOf(left, right)
            : 'public';
    }

    /** `x.controlledBy !== userId`, alone or as `!isDM && …`: refused unless it is the owner (or the DM) */
    private differs(e: ts.BinaryExpression, env: Env): string {
        if (e.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) {
            const right = this.denied(e.right, env);

            if (this.ev.truth(e.left, env)) return right;

            return anyOf(this.denied(e.left, env), right);
        }

        if (
            e.operatorToken.kind !==
                ts.SyntaxKind.ExclamationEqualsEqualsToken ||
            !/(^|\.)userId$/.test(e.right.getText())
        )
            return 'public';

        const field = unwrap(e.left).getText().split('.').at(-1) ?? '';

        return OWNER_FIELDS[field] ?? 'public';
    }

    refuses(raw: ts.Expression, env: Env): boolean {
        const e = unwrap(raw);

        if (
            e.kind === ts.SyntaxKind.FalseKeyword ||
            e.kind === ts.SyntaxKind.NullKeyword ||
            (ts.isIdentifier(e) && e.text === 'undefined')
        )
            return true;

        if (ts.isIdentifier(e)) return this.answered(e);

        // no body: a redirect or a bare status tells nothing
        if (ts.isNewExpression(e))
            return e.arguments?.[0]?.kind === ts.SyntaxKind.NullKeyword;

        if (!ts.isCallExpression(e)) return false;

        if (
            REFUSALS.test(e.expression.getText()) ||
            e.arguments.some((arg) => this.failing(arg, env))
        )
            return true;

        if (
            e.arguments.some(
                (arg) => ts.isIdentifier(arg) && this.answered(arg)
            )
        )
            return true;

        const fn = this.ev.value(e.expression, env);

        if (fn.k !== 'fn') return false;

        const [only, ...rest] = returnsOf(fn.node);

        return (
            !!only &&
            !rest.length &&
            only !== raw &&
            ts.isNewExpression(unwrap(only)) &&
            this.refuses(only, fn.env)
        );
    }

    /** A status of 400 and up, as a number or as `{ status }`. */
    private failing(arg: ts.Expression, env: Env): boolean {
        const value = ts.isObjectLiteralExpression(arg)
            ? this.ev.prop(this.ev.value(arg, env), 'status')
            : ts.isNumericLiteral(arg)
              ? this.ev.value(arg, env)
              : null;

        return value?.k === 'lit' && Number(value.v) >= 400;
    }

    /** The side of a choice that hands on the refusal it was chosen for. */
    handsOn(raw: ts.Expression): boolean {
        const e = unwrap(raw);

        return ts.isIdentifier(e) && this.answered(e);
    }

    /** `if (x instanceof NextResponse) return x` hands on the refusal of a guard or of the body parser. */
    private answered(e: ts.Identifier): boolean {
        for (let p: ts.Node = e; p && !ts.isFunctionLike(p); p = p.parent)
        {
            const asked = ts.isIfStatement(p)
                ? p.expression
                : ts.isConditionalExpression(p)
                  ? p.condition
                  : null;

            if (
                asked &&
                new RegExp(
                    `\\b${e.text} instanceof (Next)?Response|'error' in ${e.text}\\b`
                ).test(asked.getText())
            )
                return true;
        }

        return false;
    }

    ignoresAnswer(raw: ts.Expression, env: Env): boolean {
        const e = unwrap(raw);

        if (!ts.isCallExpression(e)) return false;

        const fn = this.ev.value(e.expression, env);

        if (fn.k !== 'fn') return false;

        const key = this.ev.keyOf(fn);

        if (key in GUARDS) return !THROWS.has(key);

        return returnsOf(fn.node).some((r) => {
            const inner = unwrap(r);

            return (
                ts.isCallExpression(inner) &&
                this.ignoresAnswer(inner, this.ev.enter(fn, []))
            );
        });
    }
}
