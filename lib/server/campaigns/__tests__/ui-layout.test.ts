import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    requireDM: vi.fn(),
    requireCampaignAccess: vi.fn(),
    findUnique: vi.fn(),
    updateMany: vi.fn(),
    findMany: vi.fn(),
    trigger: vi.fn(),
    after: [] as (() => Promise<void>)[],
}));

vi.mock('server-only', () => ({}));
vi.mock('next/server', async (original) => ({
    ...(await original<typeof import('next/server')>()),
    after: (run: () => Promise<void>) => m.after.push(run),
}));
vi.mock('@/lib/utils/api/api-auth', () => ({
    requireDM: m.requireDM,
    requireCampaignAccess: m.requireCampaignAccess,
}));
vi.mock('@/lib/db', () => ({
    prisma: {
        campaign: { findUnique: m.findUnique, updateMany: m.updateMany },
        battleScene: { findMany: m.findMany },
    },
}));
vi.mock('@/lib/pusher/server', () => ({ pusherServer: {} }));
vi.mock('@/lib/pusher/safe-trigger', () => ({ safePusherTrigger: m.trigger }));

import { GET, PUT } from '@/app/api/campaigns/[id]/interface/route';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { errorResponse } from '@/lib/utils/api/response/api-response';

const params = { params: Promise.resolve({ id: 'c1' }) };

const put = (body: unknown) =>
    PUT(
        new Request('http://x', {
            method: 'PUT',
            body: JSON.stringify(body),
            headers: { 'content-type': 'application/json' },
        }),
        params
    );

const battle = { blocks: { dock: { z: 'br', w: 11, h: 3 } } };

/** Unrepaired on purpose: a save of the other screen must not touch it */
const world = { blocks: { radar: 'junk' }, extra: 1 };

const layout = { v: 1, battle };

const save = (body: object) => ({
    screen: 'battle',
    baseVersion: 3,
    layout: battle,
    ...body,
});

const stored = (uiLayout: unknown) =>
    m.findUnique.mockResolvedValue({ uiLayout, uiVersion: 3 });

const written = () => m.updateMany.mock.calls[0][0].data.uiLayout;

const flush = () => Promise.all(m.after.splice(0).map((run) => run()));

/** Honours the status filter so a completed battle is really left out */
const battles = (...statuses: string[]) =>
    m.findMany.mockImplementation(({ where }) =>
        Promise.resolve(
            statuses
                .map((status, i) => ({ id: `b${i + 1}`, status }))
                .filter((b) => b.status !== where.status.not)
        )
    );

beforeEach(() => {
    vi.clearAllMocks();
    m.after.length = 0;
    m.requireDM.mockResolvedValue({ isDM: true });
    m.requireCampaignAccess.mockResolvedValue({ isDM: false });
    m.findUnique.mockResolvedValue({ uiLayout: layout, uiVersion: 3 });
    m.updateMany.mockResolvedValue({ count: 1 });
    battles('prepared', 'active', 'completed');
});

describe('campaign interface route', () => {
    it('a player reads it, privately', async () => {
        const res = await GET(new Request('http://x'), params);

        expect(res.status).toBe(200);
        expect(res.headers.get('cache-control')).toBe('private, no-store');
        expect((await res.json()).version).toBe(3);
    });

    it('a stranger reads nothing', async () => {
        m.requireCampaignAccess.mockResolvedValue(
            errorResponse(API_ERRORS.FORBIDDEN, 403)
        );

        expect((await GET(new Request('http://x'), params)).status).toBe(403);
        expect(m.findUnique).not.toHaveBeenCalled();
    });

    it('a player cannot save', async () => {
        m.requireDM.mockResolvedValue(errorResponse(API_ERRORS.FORBIDDEN, 403));

        expect((await put(save({}))).status).toBe(403);
        expect(m.updateMany).not.toHaveBeenCalled();
    });

    it.each([
        [
            'an overlap',
            {
                dm: { z: 'r1', w: 7, h: 12 },
                log: { z: 'r1', w: 6, h: 8 },
            },
        ],
        ['a required block switched off', { dock: null }],
        ['an unknown zone', { dock: { z: 'xx', w: 11, h: 3 } }],
        ['a copy of the hero', { 'hero~2': { z: 'bl', w: 9, h: 4 } }],
        [
            'an audience without a copy',
            { party: { z: 'li', w: 5, h: 8, see: 'dm' } },
        ],
    ])('rejects %s with 400', async (_, blocks) => {
        const res = await put(save({ layout: { blocks } }));

        expect(res.status).toBe(400);
        expect(m.updateMany).not.toHaveBeenCalled();
    });

    it.each([
        ['crumbs switched off', 'world', { crumbs: null }],
        [
            'a world overlap',
            'world',
            {
                places: { z: 'l1', w: 9, h: 12 },
                work: { z: 'l1', w: 10, h: 11 },
            },
        ],
        ['a battle block on the world screen', 'world', { dock: null }],
        ['a world block on the battle screen', 'battle', { crumbs: null }],
        [
            'an audience on the map path itself',
            'world',
            {
                crumbs: { z: 'tc', w: 10, h: 1, see: 'dm' },
                'crumbs~2': { z: 'b2', w: 10, h: 1 },
            },
        ],
    ])('rejects %s with 400', async (_, screen, blocks) => {
        const res = await put(save({ screen, layout: { blocks } }));

        expect(res.status).toBe(400);
        expect(m.updateMany).not.toHaveBeenCalled();
    });

    it('saves a copy with its audience', async () => {
        const blocks = {
            party: { z: 'li', w: 5, h: 8 },
            'party~2': { z: 'ri', w: 5, h: 8, see: 'dm' },
        };

        expect((await put(save({ layout: { blocks } }))).status).toBe(200);
    });

    it('reads a broken copy without failing', async () => {
        stored({
            v: 1,
            battle: {
                blocks: {
                    party: { z: 'li', w: 5, h: 8, see: 'dm' },
                    'hero~2': { z: 'bl', w: 9, h: 4 },
                    'log~2': 'junk',
                },
            },
            world: {
                blocks: {
                    crumbs: { z: 'tc', w: 10, h: 1, see: 'player' },
                },
            },
        });

        const res = await GET(new Request('http://x'), params);

        const { layout: read } = await res.json();

        expect(res.status).toBe(200);
        expect(read.battle.blocks.party).not.toHaveProperty('see');
        expect(read.battle.blocks).not.toHaveProperty('hero~2');
        expect(read.battle.blocks).not.toHaveProperty('log~2');
        expect(read.world.blocks.crumbs).not.toHaveProperty('see');
    });

    it('a battle save carries the world part over as it is', async () => {
        stored({ v: 1, world });

        const res = await put(save({}));

        expect(res.status).toBe(200);
        expect(written()).toEqual({ v: 1, battle, world });
    });

    it('a world save carries the battle part over as it is', async () => {
        const broken = { blocks: { radar: 'junk' } };

        stored({ v: 1, battle: broken });

        await put(save({ screen: 'world', layout: { blocks: {} } }));

        expect(written()).toEqual({
            v: 1,
            battle: broken,
            world: { blocks: {} },
        });
    });

    it('«standard» on one screen leaves the other', async () => {
        stored({ v: 1, battle, world });

        await put(save({ layout: null }));

        expect(written()).toEqual({ v: 1, world });
    });

    it('a world save tells only the show channel', async () => {
        await put(save({ screen: 'world', layout: null }));
        await flush();

        expect(m.findMany).not.toHaveBeenCalled();
        expect(
            m.trigger.mock.calls.map(([, channel, event]) => [channel, event])
        ).toEqual([['private-show-c1', 'battle-ui']]);
    });

    it('answers a stale version with 409 and announces nothing', async () => {
        expect((await put(save({ baseVersion: 2 }))).status).toBe(409);
        expect(m.updateMany).not.toHaveBeenCalled();

        m.updateMany.mockResolvedValue({ count: 0 });
        expect((await put(save({}))).status).toBe(409);
        await flush();
        expect(m.trigger).not.toHaveBeenCalled();
    });

    it('saves over the base version and tells every unfinished battle', async () => {
        const res = await put(save({}));

        expect((await res.json()).version).toBe(4);
        expect(m.updateMany).toHaveBeenCalledWith(
            expect.objectContaining({ where: { id: 'c1', uiVersion: 3 } })
        );

        await flush();

        expect(
            m.trigger.mock.calls.map(([, channel, event]) => [channel, event])
        ).toEqual([
            ['private-battle-b1', 'battle-ui'],
            ['private-battle-b2', 'battle-ui'],
        ]);
        expect(m.trigger.mock.calls[0][3].version).toBe(4);
    });

    it('stores «standard» as no layout', async () => {
        const res = await put(save({ layout: null }));

        expect((await res.json()).layout).toBeNull();
        expect(written()).toBe(Prisma.DbNull);
    });
});
