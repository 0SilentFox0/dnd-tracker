import ts from 'typescript';

const FIELD = 'activeEffects';

const APPENDS = 'addActiveEffect';

const LIST_WRITER = 'withActiveEffects';

const unwrap = (n: ts.Expression): ts.Expression =>
    ts.isParenthesizedExpression(n) ||
    ts.isAsExpression(n) ||
    ts.isSatisfiesExpression(n) ||
    ts.isNonNullExpression(n)
        ? unwrap(n.expression)
        : n;

const enclosing = (n: ts.Node): ts.Node[] =>
    n.parent ? [n.parent, ...enclosing(n.parent)] : [];

/** Nearest binding of an identifier: a parameter counts as the list handed in, a `const` as its initializer. */
function bindingOf(id: ts.Identifier): ts.Expression | 'param' | undefined {
    for (const scope of enclosing(id)) {
        if (
            ts.isFunctionLike(scope) &&
            scope.parameters.some((p) => p.name.getText() === id.text)
        )
            return 'param';

        if (!ts.isBlock(scope) && !ts.isSourceFile(scope)) continue;

        for (const st of scope.statements) {
            if (!ts.isVariableStatement(st)) continue;

            const found = st.declarationList.declarations.find(
                (d) => d.name.getText() === id.text
            );

            if (found)
                return st.declarationList.flags & ts.NodeFlags.Const
                    ? found.initializer
                    : undefined;
        }
    }

    return undefined;
}

/** True when every effect of the source list is still there: mapped in place or appended to. */
function keepsAll(expr: ts.Expression): boolean {
    const n = unwrap(expr);

    if (ts.isPropertyAccessExpression(n)) return n.name.text === FIELD;

    if (ts.isIdentifier(n)) {
        const bound = bindingOf(n);

        return bound === 'param' || (!!bound && keepsAll(bound));
    }

    if (ts.isConditionalExpression(n))
        return keepsAll(n.whenTrue) && keepsAll(n.whenFalse);

    if (ts.isArrayLiteralExpression(n))
        return n.elements.some(
            (e) => ts.isSpreadElement(e) && keepsAll(e.expression)
        );

    if (!ts.isCallExpression(n)) return false;

    if (ts.isIdentifier(n.expression)) return n.expression.text === APPENDS;

    return (
        ts.isPropertyAccessExpression(n.expression) &&
        n.expression.name.text === 'map' &&
        keepsAll(n.expression.expression)
    );
}

/** `activeEffects: []` in a literal built from scratch creates a participant, it does not strip one. */
const isFresh = (literal: ts.Node, value: ts.Expression) =>
    ts.isObjectLiteralExpression(literal) &&
    !literal.properties.some(ts.isSpreadAssignment) &&
    ts.isArrayLiteralExpression(value) &&
    value.elements.length === 0;

const returned = (fn: ts.Expression): ts.Expression | undefined => {
    if (!ts.isArrowFunction(fn)) return undefined;

    if (!ts.isBlock(fn.body)) return fn.body;

    const last = fn.body.statements.at(-1);

    return last && ts.isReturnStatement(last) ? last.expression : undefined;
};

/** Lines that write `activeEffects` in a way that can lose an effect. */
export function lossyEffectWrites(file: string, text: string): number[] {
    if (!text.includes(FIELD) && !text.includes(LIST_WRITER)) return [];

    const source = ts.createSourceFile(
        file,
        text,
        ts.ScriptTarget.Latest,
        true
    );

    const lines: number[] = [];

    const flag = (n: ts.Node) =>
        lines.push(
            source.getLineAndCharacterOfPosition(n.getStart(source)).line + 1
        );

    const visit = (n: ts.Node) => {
        if (
            ts.isPropertyAssignment(n) &&
            n.name.getText(source) === FIELD &&
            !isFresh(n.parent, n.initializer) &&
            !keepsAll(n.initializer)
        )
            flag(n);

        if (
            ts.isShorthandPropertyAssignment(n) &&
            n.name.text === FIELD &&
            !keepsAll(n.name)
        )
            flag(n);

        if (
            ts.isBinaryExpression(n) &&
            n.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
            ts.isPropertyAccessExpression(n.left) &&
            n.left.name.text === FIELD &&
            !keepsAll(n.right)
        )
            flag(n);

        if (
            ts.isCallExpression(n) &&
            ts.isIdentifier(n.expression) &&
            n.expression.text === LIST_WRITER &&
            n.arguments[1]
        ) {
            const out = returned(n.arguments[1]);

            if (!out || !keepsAll(out)) flag(n);
        }

        ts.forEachChild(n, visit);
    };

    visit(source);

    return lines;
}
