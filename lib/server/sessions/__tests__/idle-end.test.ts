import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    updateMany: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    announce: vi.fn(),
    buildSummary: vi.fn(),
    lastActivity: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
    prisma: {
        worldSession: {
            updateMany: m.updateMany,
            findFirst: m.findFirst,
            findMany: m.findMany,
        },
    },
}));
vi.mock('@/lib/server/sessions/events', () => ({
    announceSessionChange: m.announce,
}));
vi.mock('@/lib/server/sessions/summary-store', () => ({
    buildAndStoreSummary: m.buildSummary,
}));
vi.mock('@/lib/server/sessions/start-state', () => ({
    readStartState: vi.fn(),
}));
vi.mock('@/lib/server/sessions/activity', () => ({
    lastActivityAt: m.lastActivity,
}));

import { endIdleSessions, endIfIdle, getActiveSession } from '../service';

const min = (n: number) => n * 60_000;

const startedAt = new Date('2026-12-17T10:00:00.000Z');

const at = (offsetMin: number) => new Date(startedAt.getTime() + min(offsetMin));

const ended = {
    id: 's1',
    campaignId: 'c1',
    name: 'Night',
    description: null,
    color: '#fff',
    startedAt,
    endedAt: startedAt,
    endReason: 'idle',
};

beforeEach(() => {
    vi.clearAllMocks();
    m.updateMany.mockResolvedValue({ count: 1 });
    m.findFirst.mockResolvedValue(ended);
    m.buildSummary.mockResolvedValue(null);
});

describe('endIfIdle', () => {
    it('never ends a session younger than 15 minutes', async () => {
        expect(await endIfIdle('c1', { id: 's1', startedAt }, at(3))).toEqual({
            ended: false,
            last: startedAt,
        });
        expect(m.lastActivity).not.toHaveBeenCalled();
        expect(m.updateMany).not.toHaveBeenCalled();
    });

    it('ends 1 ms after the last activity so the exclusive window keeps it', async () => {
        const last = at(20);

        m.lastActivity.mockResolvedValue(last);

        expect(await endIfIdle('c1', { id: 's1', startedAt }, at(60))).toEqual({
            ended: true,
            last,
        });
        expect(m.updateMany.mock.calls[0][0].data).toEqual({
            endedAt: new Date(last.getTime() + 1),
            endReason: 'idle',
        });
    });

    it('ends just after startedAt when nothing happened', async () => {
        m.lastActivity.mockResolvedValue(startedAt);

        await endIfIdle('c1', { id: 's1', startedAt }, at(600));

        expect(m.updateMany.mock.calls[0][0].data.endedAt).toEqual(
            new Date(startedAt.getTime() + 1)
        );
    });

    it('rejects when a battle event is 5 minutes old', async () => {
        m.lastActivity.mockResolvedValue(at(55));

        expect(await endIfIdle('c1', { id: 's1', startedAt }, at(60))).toEqual({
            ended: false,
            last: at(55),
        });
        expect(m.updateMany).not.toHaveBeenCalled();
    });
});

describe('getActiveSession', () => {
    it('ends an idle session lazily and answers null', async () => {
        m.findFirst
            .mockResolvedValueOnce({ id: 's1', name: 'Night', startedAt })
            .mockResolvedValue(ended);
        m.lastActivity.mockResolvedValue(startedAt);
        vi.useFakeTimers({ now: at(120) });

        try {
            expect(await getActiveSession('c1')).toBeNull();
        } finally {
            vi.useRealTimers();
        }

        expect(m.updateMany).toHaveBeenCalledOnce();
    });

    it('returns a fresh session untouched', async () => {
        const session = { id: 's1', name: 'Night', startedAt: new Date() };

        m.findFirst.mockResolvedValueOnce(session);

        expect(await getActiveSession('c1')).toBe(session);
        expect(m.updateMany).not.toHaveBeenCalled();
    });

    it('answers null without a session', async () => {
        m.findFirst.mockResolvedValueOnce(null);

        expect(await getActiveSession('c1')).toBeNull();
    });
});

describe('endIdleSessions', () => {
    it('queries stale sessions with a cap and keeps going after a failure', async () => {
        m.findMany.mockResolvedValue([
            { id: 'a', campaignId: 'c1', startedAt },
            { id: 'b', campaignId: 'c2', startedAt },
            { id: 'c', campaignId: 'c3', startedAt },
        ]);
        m.lastActivity
            .mockRejectedValueOnce(new Error('db'))
            .mockResolvedValue(startedAt);

        const n = await endIdleSessions(at(120));

        expect(n).toBe(2);
        expect(m.findMany.mock.calls[0][0].take).toBe(200);
        expect(m.findMany.mock.calls[0][0].where).toEqual({
            endedAt: null,
            startedAt: { lt: at(105) },
            campaign: { demoOwnerId: null, kind: 'campaign' },
        });
        expect(m.findMany.mock.calls[0][0].orderBy).toEqual({
            startedAt: 'asc',
        });
    });
});
