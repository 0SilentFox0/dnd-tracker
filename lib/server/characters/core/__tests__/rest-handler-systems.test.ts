import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { D6POOL_SYSTEM } from '@/lib/__tests__/fixtures/d6pool/definition';
import { describeCharacterLog } from '@/lib/utils/characters/resources/describe-log';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { parseRules } from '@/lib/utils/rules/schema';
import { installModules } from '@/lib/utils/rules/systems/lookup';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

vi.mock('@/lib/utils/rules/systems/meta', async (importOriginal) => {
    const { withD6poolMeta } = await import(
        '@/lib/__tests__/fixtures/d6pool/meta'
    );

    return withD6poolMeta(await importOriginal());
});

const m = vi.hoisted(() => ({
    findMany: vi.fn(),
    build: vi.fn(),
}));

const tx = {
    $queryRaw: vi.fn(async () => []),
    $executeRaw: vi.fn(async () => 1),
};

vi.mock('@/lib/db', () => ({
    prisma: {
        character: { findMany: m.findMany },
        $transaction: (fn: (t: unknown) => unknown) => fn(tx),
    },
}));
vi.mock('@/lib/server/characters/battle-lock', () => ({
    assertNotInActiveBattle: vi.fn(),
}));
vi.mock('@/lib/server/characters/log', () => ({ writeCharacterLog: vi.fn() }));
vi.mock('../rest-party', () => ({ buildRestingParty: m.build }));
vi.mock('@/lib/server/campaigns/game-clock', () => ({
    advanceGameClock: vi.fn(async () => 0),
    publishGameClock: vi.fn(),
    restMinutesOf: () => 0,
}));

const { restParty } = await import('../rest-handler');

installModules({ d6pool: D6POOL_SYSTEM });

const cls = (id: string, hitDie: number) => ({
    id,
    name: id,
    hitDie,
    subclasses: [],
});

const persist = (rules: typeof DEFAULT_RULES, longRestHitDice = 'half') => ({
    ...rules,
    outOfCombat: {
        ...rules.outOfCombat,
        persistResources: true,
        longRestHitDice,
    },
});

const access = (rules: unknown) =>
    ({ userId: 'u', campaign: { id: 'camp', maxLevel: 20, rules } }) as never;

const stored = () => ({
    hp: 3,
    tempHp: 4,
    exhaustion: 2,
    slotsSpent: { '1': 2, pact: 1 },
    charges: {
        short: { used: 1, rest: 'short' },
        long: { used: 3, rest: 'long' },
        regain: { used: 3, rest: 'long', regain: 1 },
        never: { used: 2, rest: null },
    },
    hitDiceSpent: { fighter: 3, wizard: 2 },
    inspiration: true,
});

const classes = [
    { classId: 'fighter', level: 3 },
    { classId: 'wizard', level: 2 },
];

const rest = async (
    rules: unknown,
    kind: 'short' | 'long' | 'close' | 'session',
    resources: object = stored()
) =>
    restParty(access(rules), { kind, characterIds: ['c1'] }).then(
        (out) => out.characters[0].resources,
        (e: { message: string }) => e.message
    );

const D20 = {
    dnd5e: persist(DEFAULT_RULES),
    homm: persist(parseRules({ system: { key: 'homm' } }) as never),
};

const D6 = persist(parseRules({ system: { key: 'd6pool' } }) as never);

beforeEach(() => {
    vi.clearAllMocks();
    m.findMany.mockImplementation(async () => [
        { id: 'c1', classes, resources: stored(), characteristics: {} },
    ]);
    m.build.mockResolvedValue({
        members: [],
        classesById: {
            fighter: cls('fighter', 10),
            wizard: cls('wizard', 6),
        },
    });
});

describe.each(Object.entries(D20))('rest of a %s party', (_name, rules) => {
    it('short', async () => {
        expect(await rest(rules, 'short')).toMatchSnapshot();
    });

    it('long, half of the hit dice', async () => {
        expect(await rest(rules, 'long')).toMatchSnapshot();
    });

    it('long, all hit dice', async () => {
        expect(
            await rest(
                persist(rules as never, 'all'),
                'long'
            )
        ).toMatchSnapshot();
    });

    it('close and a dead hero', async () => {
        expect(await rest(rules, 'close')).toMatchSnapshot();

        m.findMany.mockImplementation(async () => [
            {
                id: 'c1',
                classes,
                resources: { dead: true, hp: 0, slotsSpent: { '1': 1 } },
                characteristics: {},
            },
        ]);

        expect(await rest(rules, 'long')).toMatchSnapshot();
    });
});

describe.each([
    ['wfrp', persist(WFRP_RULES)],
    ['d6pool', D6],
])('rest of a %s party', (_name, rules) => {
    it('has no short or long rest, gives back at a session', async () => {
        for (const kind of ['short', 'long', 'close'] as const)
            expect(await rest(rules, kind)).toMatch(/rest/i);

        expect(await rest(rules, 'session')).toMatchSnapshot();
    });
});

describe('journal lines of a rest', () => {
    const lines = [
        ['hit_die', { die: 8, roll: 5, healed: 6, hpBefore: 1, hpAfter: 7 }],
        ['arcane_recovery', { levels: 3 }],
        ['short_rest', {}],
        ['long_rest', {}],
        ['rest_closed', {}],
        [
            'short_rest',
            {
                restAbilities: [
                    { ability: 'A', sourceId: 'a', targetId: 'b', tempHp: 3 },
                ],
            },
        ],
    ] as const;

    it.each(Object.entries(D20))('%s', (_name, rules) => {
        expect(
            lines.map(([kind, data]) =>
                describeCharacterLog({ kind, data } as never, rules as never)
            )
        ).toMatchSnapshot();
    });
});
