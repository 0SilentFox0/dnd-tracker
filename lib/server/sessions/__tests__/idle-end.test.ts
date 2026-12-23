import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    updateMany: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    announce: vi.fn(),
    buildSummary: vi.fn(),
    lastActivity: vi.fn(),
    presence: vi.fn(),
    closeRoom: vi.fn(),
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
vi.mock('next/server', () => ({ after: (fn: () => unknown) => void fn() }));
vi.mock('@/lib/server/call/livekit', () => ({
    callPresence: m.presence,
    closeCallRoom: m.closeRoom,
    isCallConfigured: () => true,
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
    m.presence.mockResolvedValue('empty');
    m.closeRoom.mockResolvedValue(undefined);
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
            session: expect.objectContaining({ id: 's1', active: false }),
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

describe('endIfIdle with a call', () => {
    const idle = async () => {
        m.lastActivity.mockResolvedValue(at(20));

        return endIfIdle('c1', { id: 's1', startedAt }, at(60));
    };

    it('keeps the session when someone is in the call', async () => {
        m.presence.mockResolvedValue('present');

        expect(await idle()).toEqual({ ended: false, last: at(60) });
        expect(m.updateMany).not.toHaveBeenCalled();
    });

    it('keeps the session when presence is unknown and activity is recent', async () => {
        m.presence.mockResolvedValue('unknown');
        m.lastActivity.mockResolvedValue(at(40));

        expect(await endIfIdle('c1', { id: 's1', startedAt }, at(60))).toEqual({
            ended: false,
            last: at(60),
        });
        expect(m.updateMany).not.toHaveBeenCalled();
    });

    it('ends on unknown presence once activity is older than two idle windows', async () => {
        m.presence.mockResolvedValue('unknown');
        m.lastActivity.mockResolvedValue(at(20));

        expect((await endIfIdle('c1', { id: 's1', startedAt }, at(55))).ended).toBe(true);
    });

    it('ends as before when the call is empty and closes the room once', async () => {
        expect((await idle()).ended).toBe(true);
        expect(m.presence).toHaveBeenCalledWith('s1');
        expect(m.closeRoom).toHaveBeenCalledOnce();
    });

    it('never asks for presence while the DB shows activity', async () => {
        m.lastActivity.mockResolvedValue(at(58));

        await endIfIdle('c1', { id: 's1', startedAt }, at(60));

        expect(m.presence).not.toHaveBeenCalled();
    });

    it('endIdleSessions skips a session with people in the call', async () => {
        m.findMany.mockResolvedValue([{ id: 's1', campaignId: 'c1', startedAt }]);
        m.lastActivity.mockResolvedValue(startedAt);
        m.presence.mockResolvedValue('present');

        expect(await endIdleSessions(at(120))).toEqual({
            ended: 0,
            failed: 0,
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

    it('skips the idle check for a minute after the last one', async () => {
        const session = { id: 'throttled', name: 'Night', startedAt };

        m.findFirst.mockResolvedValue(session);
        m.lastActivity.mockResolvedValue(new Date('2026-12-17T11:59:00.000Z'));
        vi.useFakeTimers({ now: at(120) });

        try {
            await getActiveSession('c1');
            await getActiveSession('c1');

            expect(m.lastActivity).toHaveBeenCalledOnce();

            vi.setSystemTime(at(122));
            await getActiveSession('c1');

            expect(m.lastActivity).toHaveBeenCalledTimes(2);
        } finally {
            vi.useRealTimers();
        }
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

        expect(await endIdleSessions(at(120))).toEqual({
            ended: 2,
            failed: 1,
        });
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
