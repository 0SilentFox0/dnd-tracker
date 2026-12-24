import { Prisma } from '@prisma/client';
import ts from 'typescript';

import { campaignRelations, layeredModels } from '@/lib/db/layer/config';

const lower = (name: string) => name.charAt(0).toLowerCase() + name.slice(1);

const MODELS = new Map(
    Prisma.dmmf.datamodel.models.map((m) => [
        m.name,
        new Map(m.fields.map((f) => [f.name, f])),
    ])
);

const MODEL_OF = new Map([...MODELS.keys()].map((n) => [lower(n), n]));

const LAYERED = layeredModels();

const CAMPAIGN_LISTS = campaignRelations();

const OPERATION = /^(find|count|aggregate|groupBy|update|delete)/;

const READ = /^(find|count|aggregate)/;

const LOGIC = new Set(['AND', 'OR', 'NOT']);

type Prop = { key: string; value: ts.Expression; node: ts.Node };

/** Queries over content models that hold only for stored rows: the rows of a template base live in tables without relations. */
export function layerViolations(file: string, text: string): string[] {
    const source = ts.createSourceFile(
        file,
        text,
        ts.ScriptTarget.Latest,
        true
    );

    const variables = new Map<string, ts.Expression>();

    const found: string[] = [];

    const report = (node: ts.Node, what: string) => {
        const { line } = source.getLineAndCharacterOfPosition(node.getStart());

        found.push(`${file}:${line + 1} ${what}`);
    };

    const objects = (
        node: ts.Expression,
        depth = 0
    ): ts.ObjectLiteralExpression[] => {
        const inner = (...nodes: ts.Expression[]) =>
            nodes.flatMap((n) => objects(n, depth + 1));

        if (depth > 8) return [];

        if (ts.isObjectLiteralExpression(node)) return [node];

        if (
            ts.isParenthesizedExpression(node) ||
            ts.isAsExpression(node) ||
            ts.isSatisfiesExpression(node) ||
            ts.isSpreadElement(node)
        )
            return inner(node.expression);

        if (ts.isConditionalExpression(node))
            return inner(node.whenTrue, node.whenFalse);

        if (ts.isBinaryExpression(node)) return inner(node.left, node.right);

        if (ts.isArrayLiteralExpression(node)) return inner(...node.elements);

        const variable = ts.isIdentifier(node) && variables.get(node.text);

        return variable ? inner(variable) : [];
    };

    const props = (node: ts.Expression): Prop[] =>
        objects(node).flatMap((o) =>
            o.properties.flatMap((p): Prop[] => {
                if (ts.isSpreadAssignment(p)) return props(p.expression);

                if (ts.isShorthandPropertyAssignment(p))
                    return [{ key: p.name.text, value: p.name, node: p }];

                return ts.isPropertyAssignment(p) &&
                    !ts.isComputedPropertyName(p.name)
                    ? [{ key: p.name.text, value: p.initializer, node: p }]
                    : [];
            })
        );

    const isContent = (model: string, key: string) =>
        (MODELS.get(model)?.get(key)?.type ?? '') in LAYERED;

    const checkWhere = (model: string, where: ts.Expression) => {
        for (const { key, value, node } of props(where)) {
            if (LOGIC.has(key)) checkWhere(model, value);
            else if (
                LAYERED[model]
                    ? key !== 'campaignId' && !LAYERED[model].baseFields.has(key)
                    : isContent(model, key)
            )
                report(node, `filter ${model}.${key}`);
        }
    };

    const checkSelection = (model: string, selection: ts.Expression) => {
        for (const { key, value, node } of props(selection)) {
            if (key === '_count') {
                for (const { value: select } of props(value))
                    for (const p of props(select))
                        if (isContent(model, p.key))
                            report(p.node, `count ${model}.${p.key}`);

                continue;
            }

            const field = MODELS.get(model)?.get(key);

            if (field?.kind !== 'object') continue;

            const resolved = LAYERED[model]
                ? LAYERED[model].relations[key]
                : model === 'Campaign' && CAMPAIGN_LISTS[key];

            if ((LAYERED[model] || isContent(model, key)) && !resolved)
                report(node, `relation ${model}.${key}`);

            checkArgs(field.type, value);
        }
    };

    const checkArgs = (model: string, args: ts.Expression) => {
        for (const { key, value } of props(args)) {
            if (key === 'where') checkWhere(model, value);

            if (key === 'include' || key === 'select')
                checkSelection(model, value);

            if (key === 'orderBy' && LAYERED[model])
                for (const p of props(value))
                    if (!LAYERED[model].baseFields.has(p.key))
                        report(p.node, `order ${model}.${p.key}`);
        }
    };

    const namesCampaign = (args: ts.Expression) => {
        const where = props(args).find((p) => p.key === 'where')?.value;

        return (
            !where ||
            !ts.isObjectLiteralExpression(where) ||
            where.properties.some(
                (p) =>
                    ts.isSpreadAssignment(p) ||
                    p.name?.getText(source) === 'campaignId'
            )
        );
    };

    const collect = (n: ts.Node) => {
        if (
            ts.isVariableDeclaration(n) &&
            ts.isIdentifier(n.name) &&
            n.initializer
        )
            variables.set(n.name.text, n.initializer);

        ts.forEachChild(n, collect);
    };

    const visit = (n: ts.Node) => {
        if (
            ts.isCallExpression(n) &&
            n.arguments[0] &&
            ts.isPropertyAccessExpression(n.expression) &&
            ts.isPropertyAccessExpression(n.expression.expression)
        ) {
            const operation = n.expression.name.text;

            const model = MODEL_OF.get(n.expression.expression.name.text);

            if (model && OPERATION.test(operation)) {
                checkArgs(model, n.arguments[0]);

                if (
                    LAYERED[model] &&
                    READ.test(operation) &&
                    !namesCampaign(n.arguments[0])
                )
                    report(n, `no campaign ${model}.${operation}`);
            }
        }

        ts.forEachChild(n, visit);
    };

    collect(source);
    visit(source);

    return found;
}
