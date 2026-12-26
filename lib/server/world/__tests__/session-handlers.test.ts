import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    MAX_WORLD_SESSIONS,
    WORLD_SESSION_COLORS,
} from '@/lib/constants/campaign/world';

const m = vi.hoisted(() => ({
    requireDM: vi.fn(),
    count: vi.fn(),
    updateMany: vi.fn(),
    create: vi.fn(),
    findUnique: vi.fn(),
    findUniqueOrThrow: vi.fn(),
    findMany: vi.fn(),
    update: vi.fn(),
    del: vi.fn(),
    publish: vi.fn(),
    groupBy: vi.fn(),
    startGame: vi.fn(),
    endGame: vi.fn(),
}));

vi.mock('@/lib/db', () => {
    const worldSession = {
        count: m.count,
        updateMany: m.updateMany,
        create: m.create,
        findUnique: m.findUnique,
        findUniqueOrThrow: m.findUniqueOrThrow,
        findMany: m.findMany,
        update: m.update,
        delete: m.del,
    };

    return {
        prisma: {
            worldSession,
            worldTravelLog: { groupBy: m.groupBy },
            $transaction: (fn: (tx: unknown) => unknown) =>
                fn({ worldSession }),
        },
    };
});
vi.mock('@/lib/utils/api/api-auth', () => ({ requireDM: m.requireDM }));
vi.mock('@/lib/server/world/world-events', () => ({
    publishWorldChanged: m.publish,
}));
vi.mock('@/lib/server/sessions/service', () => ({
    startGameSession: m.startGame,
    endGameSession: m.endGame,
}));

import {
    sessionDeleteHandler,
    sessionPatchHandler,
    sessionsListHandler,
    sessionStartHandler,
} from '../session-handlers';
import { startSession, WorldSessionError } from '../session-store';

const row = (over: Record<string, unknown> = {}) => ({
    id: 's1',
    campaignId: 'c1',
    name: 'Night',
    description: null,
    color: '#fff',
    startedAt: new Date(0),
    endedAt: null,
    endReason: null,
    ...over,
});

const req = (body: unknown) =>
    new Request('http://localhost/x', {
        method: 'POST',
        body: JSON.stringify(body),
    });

beforeEach(() => {
    vi.clearAllMocks();
    m.requireDM.mockResolvedValue({ userId: 'u1', isDM: true });
    m.count.mockResolvedValue(0);
    m.groupBy.mockResolvedValue([]);
    m.create.mockImplementation(async ({ data }) => row(data));
});

describe('sessions', () => {
    it('lists sessions newest first', async () => {
        m.findMany.mockResolvedValue([row()]);

        const res = await sessionsListHandler('c1');

        expect(m.findMany.mock.calls[0][0].orderBy).toEqual({
            startedAt: 'desc',
        });
        expect((await res.json())[0]).toMatchObject({ id: 's1', active: true });
    });

    it('lists entry counts per session with a single groupBy', async () => {
        m.findMany.mockResolvedValue([row(), row({ id: 's2' })]);
        m.groupBy.mockResolvedValue([{ sessionId: 's1', _count: { _all: 7 } }]);

        const body = await (await sessionsListHandler('c1')).json();

        expect(m.groupBy).toHaveBeenCalledTimes(1);
        expect(m.groupBy.mock.calls[0][0]).toMatchObject({
            by: ['sessionId'],
        });
        expect(body.map((s: { entryCount: number }) => s.entryCount)).toEqual([
            7, 0,
        ]);
    });

    it('start goes through the game session service with the DM id', async () => {
        m.startGame.mockResolvedValue({ id: 's9', name: 'New' });

        const res = await sessionStartHandler(
            req({ name: 'New', color: '#aabbcc' }),
            'c1'
        );

        expect(res.status).toBe(201);
        expect(m.startGame).toHaveBeenCalledWith('c1', {
            name: 'New',
            color: '#aabbcc',
            byUserId: 'u1',
        });
    });

    it('answers 409 with the store error code', async () => {
        m.startGame.mockRejectedValue(
            new WorldSessionError(API_ERRORS.WORLD_SESSION_CONFLICT)
        );

        const res = await sessionStartHandler(req({ name: 'New' }), 'c1');

        expect(res.status).toBe(409);
        expect((await res.json()).error).toBe(
            API_ERRORS.WORLD_SESSION_CONFLICT
        );
    });

    it('store picks the next palette colour and does not end the active row itself', async () => {
        m.count.mockResolvedValue(2);

        const created = await startSession('c1', { name: 'New' });

        expect(m.updateMany).not.toHaveBeenCalled();
        expect(created.color).toBe(WORLD_SESSION_COLORS[2]);
    });

    it('store stores startState and startedById', async () => {
        await startSession(
            'c1',
            { name: 'New' },
            { startState: { quests: [] }, startedById: 'u1' }
        );

        expect(m.create.mock.calls[0][0].data).toMatchObject({
            startState: { quests: [] },
            startedById: 'u1',
        });
    });

    it('store maps a unique active index violation to the conflict error', async () => {
        m.create.mockRejectedValue(
            new Prisma.PrismaClientKnownRequestError('dup', {
                code: 'P2002',
                clientVersion: 'x',
            })
        );

        await expect(startSession('c1', { name: 'New' })).rejects.toMatchObject(
            {
                code: API_ERRORS.WORLD_SESSION_CONFLICT,
            }
        );
    });

    it('store refuses to start past the limit', async () => {
        m.count.mockResolvedValue(MAX_WORLD_SESSIONS);

        await expect(startSession('c1', { name: 'New' })).rejects.toMatchObject(
            {
                code: API_ERRORS.WORLD_SESSION_LIMIT,
            }
        );
        expect(m.create).not.toHaveBeenCalled();
    });

    it('PATCH end goes through endGameSession with the dm reason', async () => {
        m.findUnique.mockResolvedValue(row());
        m.findUniqueOrThrow.mockResolvedValue(row({ endedAt: new Date(1) }));

        const res = await sessionPatchHandler(req({ end: true }), 'c1', 's1');

        expect(m.endGame).toHaveBeenCalledWith('c1', 's1', 'dm');
        expect(m.update).not.toHaveBeenCalled();
        expect(m.publish).not.toHaveBeenCalled();
        expect((await res.json()).active).toBe(false);
    });

    it('PATCH end together with a rename ends first, then applies the fields', async () => {
        m.findUnique.mockResolvedValue(row());
        m.update.mockImplementation(async ({ data }) =>
            row({ ...data, endedAt: new Date(1) })
        );

        await sessionPatchHandler(
            req({ end: true, name: 'Renamed' }),
            'c1',
            's1'
        );

        expect(m.endGame).toHaveBeenCalledWith('c1', 's1', 'dm');
        expect(m.update.mock.calls[0][0].data).toEqual({ name: 'Renamed' });
    });

    it('PATCH rename does not end the session', async () => {
        m.findUnique.mockResolvedValue(row());
        m.update.mockImplementation(async ({ data }) => row(data));

        await sessionPatchHandler(req({ name: 'Renamed' }), 'c1', 's1');

        expect(m.update.mock.calls[0][0].data).toEqual({ name: 'Renamed' });
    });

    it('DELETE removes the session row only', async () => {
        m.findUnique.mockResolvedValue(row());

        const res = await sessionDeleteHandler('c1', 's1');

        expect(res.status).toBe(200);
        expect(m.del).toHaveBeenCalledWith({ where: { id: 's1' } });
        expect(m.publish).toHaveBeenCalledWith('c1', null, {
            kind: 'session',
        });
    });

    it('rejects a session of another campaign and an unknown one', async () => {
        m.findUnique.mockResolvedValue(row({ campaignId: 'other' }));

        expect((await sessionDeleteHandler('c1', 's1')).status).toBe(404);

        m.findUnique.mockResolvedValue(null);

        const res = await sessionPatchHandler(req({ end: true }), 'c1', 's1');

        expect(res.status).toBe(404);
        expect((await res.json()).error).toBe(
            API_ERRORS.WORLD_SESSION_NOT_FOUND
        );
        expect(m.update).not.toHaveBeenCalled();
        expect(m.del).not.toHaveBeenCalled();
    });
});
