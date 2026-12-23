import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { readSource, sources } from './helpers/source-files';

/** Files that read a whole campaign row (with `rules` and `inviteCode`) and never send it to a player. */
const SERVER_ONLY: Record<string, string> = {
    'lib/server/campaigns/access.ts': 'server pages; they pass picked fields',
    'lib/server/campaigns/list-for-user.ts': 'the server-rendered list page',
    'lib/server/campaigns/join-campaign.ts': 'join checks',
    'lib/server/campaigns/create-campaign.ts': 'source of a new campaign',
    'lib/server/templates/prepare-source.ts': 'source of a new campaign',
};

const GATE = 'campaignForViewer';

const keysOf = (n: ts.ObjectLiteralExpression) =>
    n.properties.flatMap((p) => (p.name ? [p.name.getText()] : []));

const wholeRow = (n: ts.Expression | undefined) =>
    !!n && ts.isObjectLiteralExpression(n) && !keysOf(n).includes('select');

function readsWholeCampaign(text: string): boolean {
    const file = ts.createSourceFile('x.ts', text, ts.ScriptTarget.Latest, true);

    const visit = (n: ts.Node): boolean => {
        if (
            ts.isCallExpression(n) &&
            /\bcampaign\.find\w+$/.test(n.expression.getText()) &&
            wholeRow(n.arguments[0])
        )
            return true;

        if (
            ts.isPropertyAssignment(n) &&
            n.name.getText() === 'campaign' &&
            (n.initializer.kind === ts.SyntaxKind.TrueKeyword ||
                (ts.isObjectLiteralExpression(n.initializer) &&
                    wholeRow(n.initializer) &&
                    keysOf(n.initializer).some((k) =>
                        ['include', 'omit'].includes(k)
                    )))
        )
            return true;

        return ts.forEachChild(n, (child) => visit(child) || undefined) ?? false;
    };

    return visit(file);
}

describe('campaign row guard: fixtures', () => {
    it.each([
        'prisma.campaign.findUnique({ where: { id } });',
        'tx.campaign.findMany({ where, include: { members: true } });',
        'prisma.character.findUnique({ where, include: { campaign: true } });',
        'prisma.character.findUnique({ where, include: { campaign: { omit: { aiInstructions: true } } } });',
    ])('flags %s', (text) => {
        expect(readsWholeCampaign(text)).toBe(true);
    });

    it.each([
        'prisma.campaign.findUnique({ where: { id }, select: { id: true } });',
        'prisma.character.findUnique({ where, select: { campaign: { select: { name: true } } } });',
        'const view = { campaign: { id, name } };',
    ])('accepts %s', (text) => {
        expect(readsWholeCampaign(text)).toBe(false);
    });
});

describe('campaign row guard: repo', () => {
    const found = ['app', 'lib/server', 'lib/utils/api', 'lib/ai', 'systems']
        .flatMap(sources)
        .filter((file) => readsWholeCampaign(readSource(file)));

    it(`a whole campaign row reaches a member only through ${GATE}`, () => {
        expect(
            found.filter(
                (file) =>
                    !SERVER_ONLY[file] && !readSource(file).includes(GATE)
            )
        ).toEqual([]);
    });

    it('the server-only list has no stale rows', () => {
        expect(
            Object.keys(SERVER_ONLY).filter((file) => !found.includes(file))
        ).toEqual([]);
    });

    it('player pages prefetch rules without the hidden sections', () => {
        const pages = sources('app/(app)').filter(
            (file) =>
                !file.includes('/dm/') &&
                readSource(file).includes('campaignKeys.rules(')
        );

        expect(pages.length).toBeGreaterThan(0);
        expect(
            pages.filter(
                (file) => !readSource(file).includes('stripPlayerHiddenRules')
            )
        ).toEqual([]);
    });
});
