import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { rankOf, UNDECIDED } from './helpers/route-guards/levels';
import {
    guardProblems,
    missingLimits,
    ROUTE_GUARDS_FILE,
    RouteGuards,
    type Table,
} from './helpers/route-guards/route-table';
import type { Guarded } from './helpers/route-guards/walk';
import { ROOT } from './helpers/static-graph';

const guards = new RouteGuards();

const code = guards.table();

const table: Table = JSON.parse(
    fs.readFileSync(path.join(ROOT, ROUTE_GUARDS_FILE), 'utf8')
);

const CAMPAIGN = / \/api\/campaigns\/\[id\]/;

const RECEIPT = 'GET /api/campaigns/[id]/assistant/intents/[intentId]/receipt';

const PUBLIC: Record<string, string> = {
    'GET /.well-known/ai-catalog.json': 'a catalogue for agents',
    'GET /.well-known/ard.json': 'a catalogue for agents',
    'GET /api/admin/me': 'says yes or no about the caller',
    'POST /api/csp-report': 'the browser sends it without a session',
    'GET /api/health': 'says ok; the deep check asks for HEALTH_SECRET',
    'GET /api/locale': 'the landing has a language too',
    'PUT /api/locale': 'the landing has a language too',
    'GET /api/openapi.json': 'the description of the public API',
    'GET /auth/callback': 'makes the session',
    'GET /auth/google': 'makes the session',
    'GET /auth/google/callback': 'makes the session',
    'POST /auth/signout': 'ends the session',
};

const UNLIMITED: Record<string, string> = {
    'GET /demo': 'a demo copy is counted by no plan',
    'POST /api/campaigns/[id]/demo/reset': 'a demo copy is counted by no plan',
    'POST /api/campaigns/[id]/save-as-template':
        'a template is not a campaign of the plan; the feature is checked',
};

const OWN_COMPARISON =
    'compares the owners of the pending entry itself, which the walk does not read';

/** Member operations of modules with no call of a check of the actor to find */
const UNCHECKED_ACTOR: Record<string, string> = {
    'crit-choice (d20)': OWN_COMPARISON,
    'fate-reaction (wfrp)': OWN_COMPARISON,
    'legendary (d20)': 'its mutation refuses whoever is not the DM',
};

const DEMO_SEEDS = [
    'lib/server/demo/seed/extras.ts',
    'lib/server/demo/seed/scenario.ts',
    'lib/server/demo/seed/world.ts',
];

const outsiders = (routes: Record<string, Guarded>) =>
    Object.entries(routes)
        .filter(
            ([route, { level }]) =>
                CAMPAIGN.test(route) && rankOf(level) < rankOf('member')
        )
        .map(([route]) => route);

describe('route guards', () => {
    it('every method asks for what route-guards.json says', () => {
        expect(guardProblems(code, table)).toEqual([]);
    });

    it('every guard is one the walk can read', () => {
        expect(
            Object.keys(code).filter((r) => code[r].startsWith(UNDECIDED))
        ).toEqual([]);
    });

    it('nothing under a campaign answers somebody who is not in it', () => {
        // the campaign may be gone: the receipt of its deletion is looked up by the user
        expect(outsiders(guards.routes)).toEqual([RECEIPT]);
    });

    it('a member operation of a module checks whose creature acts, or says here why not', () => {
        const unchecked = Object.entries(code)
            .filter(
                ([route, row]) =>
                    / \/api\/.*\/battles\/.*\/system\/.* \(/.test(route) &&
                    row === 'member'
            )
            .map(([route]) => route.replace(/.*\/system\//, ''));

        expect(unchecked.sort()).toEqual(Object.keys(UNCHECKED_ACTOR).sort());
    });

    it('only these answer everybody', () => {
        expect(
            Object.keys(code)
                .filter((r) => code[r].startsWith('public'))
                .sort()
        ).toEqual(Object.keys(PUBLIC).sort());
    });

    it('admin, cron and ops routes ask for an admin or a secret', () => {
        const open = Object.entries(code).filter(
            ([route, guard]) =>
                (/ \/api\/admin\/(?!me$)/.test(route) &&
                    guard !== 'platform admin') ||
                (/ \/api\/(cron|ops)\//.test(route) &&
                    !/^(platform admin|secret \w+_SECRET)$/.test(guard))
        );

        expect(open).toEqual([]);
    });

    it('whatever creates a row a plan limits checks the limit', () => {
        const offenders = Object.entries(guards.routes).filter(
            ([, guarded]) => missingLimits(guarded).length
        );

        expect(offenders.map(([route]) => route).sort()).toEqual(
            Object.keys(UNLIMITED).sort()
        );
    });

    // the assistant finds its actions by name, so its writes are not on the way of any route
    it('so does whatever creates one without a route', () => {
        expect(guards.unlimitedCreators()).toEqual(DEMO_SEEDS);
    });
});

const FILE = 'app/api/campaigns/[id]/imagined/route.ts';

const POST = 'POST /api/campaigns/[id]/imagined';

const IMPORTS = `
import { NextResponse } from 'next/server';
import { requireAuth, requireCampaignAccess, requireDM } from '@/lib/utils/api/api-auth';
import { withAccess, withDM } from '@/lib/utils/api/access/as-dm';
import { withBody, withUser } from '@/lib/utils/api/access/with-user';
import { assertCampaignOwner } from '@/lib/server/campaigns/action-service/owner';
import { prisma } from '@/lib/db';
`;

const imagine = (body: string, before = '') =>
    guards.imagine(
        FILE,
        `${IMPORTS}${before}
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    ${body}
    return NextResponse.json(await prisma.unit.findMany({ where: { campaignId: id } }));
}`
    );

const asks = (body: string, before?: string) =>
    guards.table(imagine(body, before))[POST];

const checked = (call: string) =>
    `const access = await ${call}; if (access instanceof NextResponse) return access;`;

describe('a route nobody wrote yet', () => {
    it.each([
        ['the DM', checked('requireDM(id)'), 'dm'],
        ['a member', checked('requireCampaignAccess(id)'), 'member'],
        ['the DM by a flag', checked('requireCampaignAccess(id, true)'), 'dm'],
        ['anybody signed in', checked('requireAuth()'), 'signed-in'],
        [
            'the DM by hand',
            `${checked('requireCampaignAccess(id)')} if (!access.isDM) return NextResponse.json({}, { status: 403 });`,
            'dm',
        ],
        [
            'the DM in a wrapper',
            "return withDM(id, 'x', async () => NextResponse.json({}));",
            'dm',
        ],
        [
            'a member in a wrapper',
            "return withAccess(id, 'x', async () => NextResponse.json({}));",
            'member',
        ],
        ['nobody: a comment', '// requireDM(id)', 'public'],
        ['nobody: a string', "console.log('requireDM(id)');", 'public'],
        ['nobody: an answer thrown away', 'await requireDM(id);', 'public'],
        [
            'nobody: a check on one way only',
            `if (req.headers.has('x')) { ${checked('requireDM(id)')} }`,
            'public',
        ],
        [
            'nobody: an answer before the check',
            `if (req.headers.has('x')) return NextResponse.json(await prisma.unit.findMany()); ${checked('requireDM(id)')}`,
            'public',
        ],
        [
            'nobody: a check nobody calls',
            `const check = async () => { ${checked('requireDM(id)')} };`,
            'public',
        ],
        [
            'whoever a variable says',
            checked("requireCampaignAccess(id, req.method === 'POST')"),
            UNDECIDED,
        ],
    ])('asks for %s', (_, body, level) => {
        expect(asks(body)).toBe(level);
    });

    const OWNER = 'await assertCampaignOwner({ campaignId: id } as never);';

    const REFUSE =
        'if (!access.isDM) return NextResponse.json({}, { status: 403 });';

    it.each([
        ['withDM', `withDM(id, 'x', async () => {`, 'campaign owner'],
        ['withAccess', `withAccess(id, 'x', async () => {`, 'campaign owner'],
        ['withUser', `withUser('x', async () => {`, 'campaign owner'],
        [
            'withBody',
            `withBody('x', req, {} as never, async () => {`,
            'campaign owner',
        ],
    ])('keeps a check made inside %s', (_, open, level) => {
        expect(
            asks(`return ${open} ${OWNER} return NextResponse.json({}); });`)
        ).toBe(level);
    });

    it('keeps a refusal by a flag inside a wrapper, and a check before a body', () => {
        expect(
            asks(
                `return withAccess(id, 'x', async (access) => { ${REFUSE} return NextResponse.json({}); });`
            )
        ).toBe('dm');
        expect(
            asks(
                "return withBody('x', req, {} as never, async () => NextResponse.json({}));"
            )
        ).toBe('signed-in');
    });

    it('does not count a check on one side of a choice', () => {
        expect(
            asks(
                `return withUser('x', async () => req.headers.has('x') ? NextResponse.json(await assertCampaignOwner({} as never)) : NextResponse.json({}));`
            )
        ).toBe('signed-in');
    });

    it('does not take a function of the same name for the guard', () => {
        expect(
            asks(
                checked('requireOwner(id)'),
                'const requireOwner = async (id: string) => ({ id });'
            )
        ).toBe('public');
    });

    it('is followed through a battle operation, a hero operation and a content resource', () => {
        const routes = guards.imagine(
            FILE,
            `
import { runBattleMutation } from '@/lib/server/battles/run-mutation';
import { operationRoute } from '@/lib/server/content/content-routes';
import { CONTENT_OPERATIONS } from '@/lib/server/content/operations/operations';
export { PUT } from '@/lib/server/characters/operations/notes';
export { DELETE } from '@/lib/server/characters/operations/delete';
export const GET = operationRoute(CONTENT_OPERATIONS['rules.get'], async () => new Response());
export const PATCH = async (req: Request, { params }: never) =>
    runBattleMutation(req, { params: await params, operation: 'map-fog' });
export const POST = async (req: Request, { params }: never) =>
    runBattleMutation(req, { params: await params, operation: 'move' });`
        );

        expect(Object.values(guards.table(routes)).sort()).toEqual([
            'dm',
            'dm',
            'member; checks actor',
            'member|token content:read',
            'owner',
        ]);
    });

    it('names a battle operation that lost its check of the actor', () => {
        const row = 'POST /api/campaigns/[id]/battles/[battleId]/attack';

        expect(
            guardProblems({ [row]: 'member' }, { [row]: table[row] })[0]
        ).toContain('LOST checks actor');
    });

    it('is refused by the rules when it lets outsiders in or creates past the plan', () => {
        expect(outsiders(imagine(checked('requireAuth()')))).toEqual([POST]);
        expect(
            outsiders(imagine(checked('requireCampaignAccess(id)')))
        ).toEqual([]);

        const deck = `${checked('requireDM(id)')} await prisma.slideDeck.create({ data: {} as never });`;

        const past = imagine(deck)[POST];

        expect(missingLimits(past)).toEqual(['decks']);

        const limited = imagine(
            deck.replace(
                'await prisma',
                'await assertDeckRoom(prisma, id); await prisma'
            ),
            "import { assertDeckRoom } from '@/lib/server/show/deck-room';"
        );

        expect(missingLimits(limited[POST])).toEqual([]);
        expect(guards.table(limited)[POST]).toBe('dm; limit decks');
    });
});

describe('guardProblems', () => {
    it('names a new route, a lower level, a lost check and a route that is gone', () => {
        const problems = guardProblems(
            {
                'GET /new': 'public',
                'GET /weaker': 'member',
                'GET /stronger': 'dm',
                'POST /lost': 'dm',
                'POST /token': 'dm|token content:write',
                'GET /same': 'dm',
            },
            {
                'GET /weaker': 'dm',
                'GET /stronger': 'member',
                'POST /lost': 'dm; limit decks',
                'POST /token': 'dm',
                'GET /same': 'dm',
                'GET /gone': 'dm',
            }
        );

        expect(problems.map((line) => line.split(',')[0])).toEqual([
            'WEAKER: GET /weaker asked for "dm"',
            'NOW OPEN TO API TOKENS: POST /token asked for "dm"',
            'LOST limit decks: POST /lost asked for "dm; limit decks"',
            `NEW: GET /new asks for "public"; if that is right`,
            'changed: GET /stronger asked for "member"',
            'gone: GET /gone',
        ]);
    });

    it('knows every guard by a function that exists', () => {
        expect(guards.unknownGuards()).toEqual([]);
    });
});
