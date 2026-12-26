import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { executeBattleOperation } from '@/lib/server/battles/execute-battle-operation';
import { readBattleScene } from '@/lib/server/battles/read/battle';
import { runBattleMutation } from '@/lib/server/battles/run-mutation';
import { runContentWriteContext } from '@/lib/server/content/write-context';
import type { Actor } from '@/lib/utils/api/access/actor';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type { PipelineDeps } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import {
    BattleAccessError,
    type LoadedBattle,
} from '@/lib/utils/battle/store';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

vi.mock('@/lib/i18n/locale/request-locale', () => ({
    getRequestLocale: vi.fn(async () => 'uk'),
}));

const params = { id: 'c1', battleId: 'b1' };

const participant = (id: string, controlledBy: string, side = 'ally') => {
    const base = createMockParticipant();

    return {
        ...base,
        basicInfo: { ...base.basicInfo, id, controlledBy, side },
    } as typeof base;
};

function loaded(
    over: Partial<LoadedBattle & { isMember: boolean }> = {}
): LoadedBattle & { isMember: boolean } {
    return {
        scene: {
            id: 'b1',
            campaignId: 'c1',
            status: 'active',
            round: 1,
            turnIndex: 0,
            version: 3,
            eventSeq: 4,
            pendingChoice: null,
            startedAt: null,
            completedAt: null,
        },
        meta: {
            name: 'Battle',
            description: null,
            setup: [],
            friendlyFire: false,
            rules: DEFAULT_RULES,
            critChoiceByDm: false,
            map: null,
            createdAt: new Date('2026-01-01'),
        },
        participants: [
            participant('hero', 'u1'),
            participant('gob', 'dm', 'enemy'),
        ],
        pending: [],
        isDM: false,
        isMember: true,
        ...over,
    };
}

const rate = (allowed: boolean) => ({
    allowed,
    count: 1,
    limit: 30,
    retryAfterSeconds: 4,
});

let order: string[] = [];

function deps(over: Partial<PipelineDeps> = {}) {
    return {
        getUserId: vi.fn(async () => 'u1'),
        rateLimit: vi.fn(async () => {
            order.push('rate');

            return rate(true);
        }),
        memberDenial: vi.fn(async () => {
            order.push('member');

            return null;
        }),
        withWrite: vi.fn(async (_id: string, cb: () => Promise<unknown>) => {
            order.push('lock');

            return cb();
        }) as unknown as NonNullable<PipelineDeps['withWrite']>,
        loadBattle: vi.fn(async () => loaded()),
        saveBattle: vi.fn(async () => ({
            battleId: 'b1',
            version: 4,
            scene: {
                status: 'active' as const,
                round: 1,
                turnIndex: 0,
                pendingChoice: null,
            },
            upserted: [],
            fullIds: [],
            removed: [],
            events: [],
        })),
        publish: vi.fn(),
        loadRecentEvents: vi.fn(async () => []),
        ...over,
    } satisfies PipelineDeps;
}

const outsider = {
    memberDenial: vi.fn(
        async () => new BattleAccessError(403, API_ERRORS.FORBIDDEN)
    ),
};

const limited = { rateLimit: vi.fn(async () => rate(false)) };

const req = (body: unknown = {}) =>
    new Request('http://x/api', { method: 'POST', body: JSON.stringify(body) });

const actor: Actor = {
    campaignId: 'c1',
    userId: 'u1',
    isDM: true,
    via: 'session',
    scopes: null,
};

const command = {
    operation: 'next-turn',
    battleId: 'b1',
    input: {},
    expectedVersion: 3,
};

const noTransaction = (d: ReturnType<typeof deps>) => {
    expect(d.withWrite).not.toHaveBeenCalled();
    expect(d.loadBattle).not.toHaveBeenCalled();
    expect(d.saveBattle).not.toHaveBeenCalled();
};

beforeEach(() => {
    order = [];
});

const entries: Array<
    [string, (d: ReturnType<typeof deps>) => Promise<number>]
> = [
    [
        'a core route',
        async (d) =>
            (await runBattleMutation(
                req(),
                { params, operation: 'next-turn' },
                d
            )).status,
    ],
    [
        'a module route',
        async (d) =>
            (await runBattleMutation(req(), { params, operation: 'channel' }, d))
                .status,
    ],
    [
        'a spell preview',
        async (d) =>
            (await runBattleMutation(
                req({ preview: true }),
                { params, operation: 'spell' },
                d
            )).status,
    ],
    [
        'the actor entry point',
        (d) =>
            executeBattleOperation(actor, command, undefined, d).then(
                () => 200,
                (error: { status: number }) => error.status
            ),
    ],
];

describe.each(entries)('admission before the campaign lock: %s', (_, call) => {
    it('a non-member opens no transaction', async () => {
        const d = deps(outsider);

        expect(await call(d)).toBe(403);
        noTransaction(d);
    });

    it('a missing battle or campaign keeps its 404 for an outsider', async () => {
        const d = deps({
            memberDenial: async () =>
                new BattleAccessError(404, API_ERRORS.NOT_FOUND),
        });

        expect(await call(d)).toBe(404);
        noTransaction(d);
    });

    it('a limited request opens no transaction', async () => {
        const d = deps(limited);

        expect(await call(d)).toBe(429);
        noTransaction(d);
    });

    it('the limit still answers before the membership', async () => {
        expect(await call(deps({ ...outsider, ...limited }))).toBe(429);
    });
});

describe('admission of an accepted request', () => {
    it('counts the limit once and takes the lock last', async () => {
        const d = deps();

        const res = await runBattleMutation(
            req(),
            { params, operation: 'next-turn' },
            d
        );

        expect(res.status).toBe(200);
        expect(d.rateLimit).toHaveBeenCalledTimes(1);
        expect(d.rateLimit).toHaveBeenCalledWith({
            userId: 'u1',
            scope: 'nextTurn',
            battleId: 'b1',
        });
        expect(d.memberDenial).toHaveBeenCalledTimes(1);
        expect(order).toEqual(['rate', 'member', 'lock']);
    });

    it('401 comes before both checks', async () => {
        const d = deps({ getUserId: async () => null });

        const res = await runBattleMutation(
            req(),
            { params, operation: 'next-turn' },
            d
        );

        expect(res.status).toBe(401);
        expect(order).toEqual([]);
    });

    it('membership revoked between the pre-check and the transaction is rejected inside', async () => {
        const d = deps({
            loadBattle: vi.fn(async () => loaded({ isMember: false })),
        });

        const res = await runBattleMutation(
            req(),
            { params, operation: 'next-turn' },
            d
        );

        expect(res.status).toBe(403);
        expect(order).toEqual(['rate', 'member', 'lock']);
        expect(d.saveBattle).not.toHaveBeenCalled();
    });

    it('membership revoked between the load and the save is rejected inside', async () => {
        const recheckAccess = vi.fn(async () => ({
            isMember: false,
            isDM: false,
        }));

        const d = deps({ recheckAccess });

        const res = await runBattleMutation(
            req(),
            { params, operation: 'next-turn' },
            d
        );

        expect(res.status).toBe(403);
        expect(recheckAccess).toHaveBeenCalledTimes(1);
        expect(d.saveBattle).not.toHaveBeenCalled();
    });

    it('inside an open write scope the caller was admitted already: no second count', async () => {
        const d = deps();

        await runContentWriteContext('c1', {}, () =>
            executeBattleOperation(actor, command, undefined, d)
        );

        expect(d.rateLimit).not.toHaveBeenCalled();
        expect(d.saveBattle).toHaveBeenCalledTimes(1);
    });
});

describe('scene read', () => {
    const readDeps = (isMember: boolean) =>
        ({
            loadAccess: vi.fn(async () => ({
                version: 2,
                status: 'active' as const,
                isMember,
                isDM: false,
            })),
        }) as unknown as Parameters<typeof readBattleScene>[3];

    it('a non-member takes no lock', async () => {
        const d = deps(outsider);

        expect((await readBattleScene(params, d)).status).toBe(403);
        noTransaction(d);
    });

    it('a revalidating member reuses the access already read', async () => {
        const d = deps();

        const res = await readBattleScene(
            params,
            d,
            'W/"b7-1-p-u1"',
            readDeps(true)
        );

        expect(res.status).toBe(200);
        expect(d.memberDenial).not.toHaveBeenCalled();
        expect(d.rateLimit).not.toHaveBeenCalled();
    });

    it('a revalidating non-member takes no lock either', async () => {
        const d = deps(outsider);

        const res = await readBattleScene(
            params,
            d,
            'W/"b7-1-p-u1"',
            readDeps(false)
        );

        expect(res.status).toBe(403);
        noTransaction(d);
    });
});
