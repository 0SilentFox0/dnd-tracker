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

const layout = {
    v: 1,
    battle: { blocks: { dock: { z: 'br', w: 11, h: 3 } } },
};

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

        expect((await put({ baseVersion: 3, layout })).status).toBe(403);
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
    ])('rejects %s with 400', async (_, blocks) => {
        const res = await put({
            baseVersion: 3,
            layout: { v: 1, battle: { blocks } },
        });

        expect(res.status).toBe(400);
        expect(m.updateMany).not.toHaveBeenCalled();
    });

    it('answers a stale version with 409 and announces nothing', async () => {
        m.updateMany.mockResolvedValue({ count: 0 });

        expect((await put({ baseVersion: 2, layout })).status).toBe(409);
        await flush();
        expect(m.trigger).not.toHaveBeenCalled();
    });

    it('saves over the base version and tells every unfinished battle', async () => {
        const res = await put({ baseVersion: 3, layout });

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
        const res = await put({ baseVersion: 3, layout: null });

        expect((await res.json()).layout).toBeNull();
    });
});
