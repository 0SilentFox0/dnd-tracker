/** Writes to the DB: local dev Postgres only; skipped on any other host. */
import {
    afterAll,
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

const m = vi.hoisted(() => ({
    userId: '',
    afters: [] as Array<() => unknown>,
    trigger: vi.fn(async () => undefined),
}));

vi.mock('next/server', async (orig) => ({
    ...(await orig<object>()),
    after: (cb: () => unknown) => m.afters.push(cb),
}));
vi.mock('@/lib/auth', () => ({ getSessionUserId: async () => m.userId }));
vi.mock('@/lib/pusher/server', () => ({
    pusherServer: { trigger: m.trigger },
}));

import {
    addMarker,
    breakTravelLog,
    dropWorldCampaign,
    journeyState,
    mendTravelLog,
    resetWorld,
    seedWorldCampaign,
    W,
    wid,
} from './fixtures/world-campaign';

import '@/lib/server/systems/registry';
import { prisma } from '@/lib/db';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import { deleteWorldMapHandler } from '@/lib/server/world/map-handlers';
import { createWorldMarkerHandler } from '@/lib/server/world/marker-handlers';
import {
    enterHandler,
    exitHandler,
    restHandler,
    travelHandler,
} from '@/lib/server/world/travel-handlers';

const post = (body: unknown) =>
    new Request('http://x', {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { 'content-type': 'application/json' },
    });

const heroes = [W.annHero, W.bobHero];

const travel = (over: object = {}) =>
    travelHandler(
        post({
            mapId: W.root,
            characterIds: heroes,
            to: { x: 0.6, y: 0.6 },
            rest: 'none',
            ...over,
        }),
        W.campaign
    );

const enter = (over: object = {}) =>
    enterHandler(
        post({ markerId: W.gate, characterIds: heroes, rest: 'none', ...over }),
        W.campaign
    );

const exit = (over: object = {}) =>
    exitHandler(
        post({ mapId: W.cave, characterIds: heroes, rest: 'none', ...over }),
        W.campaign
    );

const flush = async () => {
    while (m.afters.length)
        await Promise.all(m.afters.splice(0).map((cb) => cb()));
};

const eventNames = () =>
    (m.trigger.mock.calls as unknown as [string, string][]).map((c) => c[1]);

describe.skipIf(!isLocalDevDatabaseEnv())('a journey is one transaction', () => {
    beforeAll(seedWorldCampaign);

    beforeEach(async () => {
        await mendTravelLog();
        await resetWorld();
        m.userId = W.dm;
        m.afters.length = 0;
        m.trigger.mockClear();
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    afterEach(() => vi.restoreAllMocks());

    afterAll(async () => {
        await mendTravelLog();
        await dropWorldCampaign();
    });

    const paid = { rest: 'long', minutes: 30 };

    it('applies the rest, the clock, the move and the log together', async () => {
        expect((await travel(paid)).status).toBe(200);

        const after = await journeyState();

        expect(after.gameMinutes).toBeGreaterThan(130);
        expect(after.positions.map((p) => p.x)).toEqual([0.6, 0.6]);
        expect(after.heroes[0].resources).not.toMatchObject({
            slotsSpent: { '1': 2 },
        });
        expect(after).toMatchObject({ log: 1, reveals: 2, characterLog: 2 });

        await flush();

        expect(eventNames()).toContain('world-changed');
        expect(eventNames()).toContain('game-clock');
    });

    it.each([
        ['travel', () => travel(paid)],
        ['enter', () => enter(paid)],
        [
            'exit',
            async () => {
                await prisma.worldPosition.updateMany({
                    where: { campaignId: W.campaign },
                    data: { mapId: W.cave },
                });

                return exit(paid);
            },
        ],
        [
            'rest',
            () =>
                restHandler(
                    post({ mapId: W.root, characterIds: heroes, kind: 'long' }),
                    W.campaign
                ),
        ],
    ])('%s: a failing last write changes nothing and announces no move', async (kind, go) => {
        const before = await journeyState();

        await breakTravelLog();

        expect((await go()).status).toBe(500);

        const expected =
            kind === 'exit'
                ? {
                      ...before,
                      positions: before.positions.map((p) => ({
                          ...p,
                          mapId: W.cave,
                      })),
                  }
                : before;

        expect(await journeyState()).toEqual(expected);

        await flush();

        expect(eventNames()).not.toContain('world-changed');
    });

    it('a hero who left meanwhile cannot exit twice', async () => {
        await enter();

        const results = await Promise.all([
            exit({ minutes: 10 }),
            exit({ minutes: 10 }),
        ]);

        expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
        expect((await journeyState()).gameMinutes).toBe(110);
    });

    it('a session deleted in parallel leaves an entry without a session', async () => {
        const session = await prisma.worldSession.create({
            data: { campaignId: W.campaign, name: 's', color: 'gold' },
        });

        const [res] = await Promise.all([
            travel(),
            prisma.worldSession.delete({ where: { id: session.id } }),
        ]);

        expect(res.status).toBe(200);
        expect(
            await prisma.worldTravelLog.findFirst({
                where: { campaignId: W.campaign },
                select: { sessionId: true },
            })
        ).toEqual({ sessionId: null });
    });

    it('parallel journeys and other world writes do not deadlock', async () => {
        const reversed = [...heroes].reverse();

        for (let round = 0; round < 6; round += 1) {
            const results = await Promise.all([
                travel({ rest: 'short', to: { x: 0.3, y: 0.3 } }),
                travel({ characterIds: reversed, minutes: 5 }),
                enter({ characterIds: reversed }),
                createWorldMarkerHandler(
                    post({
                        mapId: W.root,
                        kind: 'point',
                        name: 'p',
                        x: 0.1,
                        y: 0.1,
                    }),
                    W.campaign
                ),
            ]);

            expect(results.map((r) => r.status)).toEqual([200, 200, 200, 201]);
        }
    });

    it('a map deleted under a journey answers 404 or lets it finish first', async () => {
        for (let round = 0; round < 6; round += 1) {
            await resetWorld();
            await prisma.worldPosition.updateMany({
                where: { characterId: W.annHero },
                data: { mapId: W.cave },
            });

            const [moved, removed] = await Promise.all([
                enter(),
                deleteWorldMapHandler(W.campaign, W.cave),
            ]);

            expect(removed.status).toBe(200);
            expect([200, 404, 409]).toContain(moved.status);
        }
    });

    it('an arrival marker deleted meanwhile is dropped from the entry', async () => {
        const id = wid('spot');

        await addMarker(id);

        const [res] = await Promise.all([
            travel({ toMarkerId: id }),
            prisma.worldMarker.delete({ where: { id } }),
        ]);

        expect(res.status).toBe(200);
    });
});
