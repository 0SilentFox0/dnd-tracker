import ts from 'typescript';

export type FunctionNode = ts.FunctionLikeDeclaration & { body: ts.Node };

export const isBodied = (node: ts.Node): node is FunctionNode =>
    (ts.isArrowFunction(node) ||
        ts.isFunctionExpression(node) ||
        ts.isFunctionDeclaration(node) ||
        ts.isMethodDeclaration(node)) &&
    !!node.body;

export function unwrap(node: ts.Expression): ts.Expression {
    let e = node;

    while (
        ts.isParenthesizedExpression(e) ||
        ts.isAwaitExpression(e) ||
        ts.isAsExpression(e) ||
        ts.isSatisfiesExpression(e) ||
        ts.isNonNullExpression(e)
    )
        e = e.expression;

    return e;
}

export const nameOf = (node: FunctionNode): string => {
    if (node.name) return node.name.getText();

    let p: ts.Node = node.parent;

    while (ts.isAsExpression(p) || ts.isParenthesizedExpression(p))
        p = p.parent;

    return ts.isVariableDeclaration(p) && ts.isIdentifier(p.name)
        ? p.name.text
        : '';
};

/** Return expressions of the function itself, not of the functions inside it. */
export function returnsOf(fn: FunctionNode): ts.Expression[] {
    if (!ts.isBlock(fn.body)) return [fn.body as ts.Expression];

    const out: ts.Expression[] = [];

    const visit = (node: ts.Node): void => {
        if (ts.isFunctionLike(node)) return;

        if (ts.isReturnStatement(node) && node.expression)
            out.push(node.expression);

        ts.forEachChild(node, visit);
    };

    ts.forEachChild(fn.body, visit);

    return out;
}
