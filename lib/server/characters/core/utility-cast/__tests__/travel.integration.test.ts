/** Writes to the DB: local dev Postgres only; skipped on any other host. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    userId: '',
    afters: [] as unknown[],
    trigger: vi.fn(async (..._args: unknown[]) => undefined),
}));

vi.mock('next/server', async (orig) => ({
    ...(await orig<object>()),
    after: (cb: () => unknown) => m.afters.push(cb()),
}));
vi.mock('@/lib/auth', () => ({ getSessionUserId: async () => m.userId }));
vi.mock('@/lib/pusher/server', () => ({
    pusherServer: { trigger: m.trigger },
}));

import '@/lib/server/systems/registry';
import { prisma } from '@/lib/db';
import {
    type CharacterGate,
    requireCharacterAccess,
} from '@/lib/server/characters/access';
import { readCharacterLog } from '@/lib/server/characters/core/read/character-log';
import { castUtilityFor } from '@/lib/server/characters/core/utility-cast/handler';
import { POST } from '@/lib/server/characters/operations/cast';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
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
} from '@/lib/server/world/__tests__/fixtures/world-campaign';

const spellId = wid('teleport');

const body = {
    spellId,
    travel: { markerId: W.gate, companionIds: [W.bobHero] },
};

const viaRoute = () =>
    POST(
        new Request('http://x', {
            method: 'POST',
            body: JSON.stringify(body),
            headers: { 'content-type': 'application/json' },
        }),
        { params: Promise.resolve({ id: W.campaign, characterId: W.annHero }) }
    );

/** The bare core, without the campaign lock of the route: the window a parallel edit could fall into. */
const viaCore = async () => {
    const gate = await requireCharacterAccess(W.campaign, W.annHero);

    return castUtilityFor(gate as CharacterGate, body);
};

const sleeping = async () => {
    const [{ n }] = await prisma.$queryRaw<Array<{ n: number }>>`
        SELECT count(*)::int AS n FROM pg_stat_activity
        WHERE datname = current_database() AND wait_event = 'PgSleep'`;

    return n;
};

describe.skipIf(!isLocalDevDatabaseEnv())('a travel spell', () => {
    beforeAll(async () => {
        await seedWorldCampaign();
        await prisma.spell.create({
            data: {
                id: spellId,
                campaignId: W.campaign,
                name: 'Teleport',
                level: 1,
                type: 'utility',
                damageType: 'none',
                spellEffects: [{ kind: 'worldTravel', companions: 1 }],
            },
        });
        await prisma.character.update({
            where: { id: W.annHero },
            data: {
                knownSpells: [spellId],
                spellSlots: { '1': { max: 3, current: 3 } },
            },
        });
    });

    beforeEach(async () => {
        await mendTravelLog();
        await resetWorld();
        m.userId = W.dm;
        m.trigger.mockClear();
    });

    afterAll(async () => {
        await mendTravelLog();
        await dropWorldCampaign();
    });

    it('spends the slot, moves the party and logs both', async () => {
        const res = await viaRoute();

        expect(res.status).toBe(200);

        const after = await journeyState();

        expect(after.heroes[0].resources).toMatchObject({
            slotsSpent: { '1': 3 },
        });
        expect(after.positions.map((p) => [p.x, p.y])).toEqual([
            [0.5, 0.5],
            [0.5, 0.5],
        ]);
        expect(after).toMatchObject({ log: 1, characterLog: 1 });

        await Promise.all(m.afters);

        expect(
            m.trigger.mock.calls.filter(([, name]) => name === 'world-changed')
        ).toContainEqual([
            `private-notify-${W.ann}`,
            'world-changed',
            expect.objectContaining({
                view: { mapId: W.root, patch: expect.any(Object) },
                journal: true,
            }),
        ]);
    });

    it('a teleport by the DM to a hidden layer names the place to the DM only', async () => {
        const layer = await prisma.worldLayer.create({
            data: { mapId: W.root, name: 'secret', visibility: 'dm' },
        });

        await prisma.worldMarker.update({
            where: { id: W.gate },
            data: { layerId: layer.id },
        });

        expect((await viaRoute()).status).toBe(200);

        const travelSeenBy = async (userId: string) => {
            m.userId = userId;

            const res = await readCharacterLog(W.campaign, W.annHero, null);

            return (await res.json()).entries[0].data.travel;
        };

        expect(await travelSeenBy(W.dm)).toMatchObject({ markerName: W.gate });
        expect(await travelSeenBy(W.ann)).toEqual({
            mapId: W.root,
            companions: 1,
        });

        await prisma.worldLayer.update({
            where: { id: layer.id },
            data: { visibility: 'all' },
        });
        await prisma.character.update({
            where: { id: W.annHero },
            data: { resources: {} },
        });
        m.userId = W.dm;

        expect((await viaRoute()).status).toBe(200);
        expect(await travelSeenBy(W.ann)).toMatchObject({ markerName: W.gate });
    });

    it('a row written before the mark names a place only while the player sees it', async () => {
        const layer = await prisma.worldLayer.create({
            data: { mapId: W.root, name: 'old secret', visibility: 'dm' },
        });

        const places = ['open', 'veiled'].map((name) => wid(`old-${name}`));

        await addMarker(places[0], { alwaysVisible: true });
        await addMarker(places[1], {
            alwaysVisible: true,
            layerId: layer.id,
        });
        await prisma.characterLog.createMany({
            data: [...places, 'gone'].map((markerName) => ({
                campaignId: W.campaign,
                characterId: W.annHero,
                kind: 'spell_cast',
                actorUserId: W.dm,
                data: {
                    name: 'Teleport',
                    travel: { mapId: W.root, markerName, companions: 0 },
                },
            })),
        });

        const namesSeenBy = async (userId: string) => {
            m.userId = userId;

            const res = await readCharacterLog(W.campaign, W.annHero, null);

            return (await res.json()).entries
                .map((e: { data: { travel: { markerName?: string } } }) =>
                    String(e.data.travel.markerName)
                )
                .sort();
        };

        expect(await namesSeenBy(W.dm)).toEqual(['gone', ...places].sort());
        expect(await namesSeenBy(W.ann)).toEqual(
            [places[0], 'undefined', 'undefined'].sort()
        );
    });

    it.each([
        ['the route', viaRoute],
        ['the core', viaCore],
    ])('%s: a failed arrival leaves nothing of the cast', async (_name, cast) => {
        const before = await journeyState();

        await breakTravelLog();

        const outcome = await cast().then(
            (r) => (r instanceof Response ? r.status : r),
            () => 500
        );

        expect(outcome).toBe(500);
        expect(await journeyState()).toEqual(before);
        expect(m.trigger).not.toHaveBeenCalled();
    });

    it('a parallel edit of the resources survives a failed arrival', async () => {
        await breakTravelLog(0.4);

        const cast = viaCore().catch(() => 'failed');

        await vi.waitFor(async () => expect(await sleeping()).toBe(1), {
            timeout: 5_000,
        });
        await prisma.character.update({
            where: { id: W.annHero },
            data: { resources: { slotsSpent: { '1': 1 }, tempHp: 7 } },
        });

        expect(await cast).toBe('failed');
        expect((await journeyState()).heroes[0].resources).toEqual({
            slotsSpent: { '1': 1 },
            tempHp: 7,
        });
    });
});
