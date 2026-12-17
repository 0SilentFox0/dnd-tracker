import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { logger } from '@/lib/utils/common/logger';

const m = vi.hoisted(() => ({
    updateMany: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    count: vi.fn(),
    announce: vi.fn(),
    buildSummary: vi.fn(),
    readStartState: vi.fn(),
    closeRoom: vi.fn(),
    configured: vi.fn(),
}));

vi.mock('@/lib/db', () => {
    const worldSession = {
        updateMany: m.updateMany,
        findFirst: m.findFirst,
        create: m.create,
        count: m.count,
    };

    return {
        prisma: {
            worldSession,
            $transaction: (fn: (tx: unknown) => unknown) =>
                fn({ worldSession }),
        },
    };
});
vi.mock('next/server', () => ({ after: (fn: () => unknown) => void fn() }));
vi.mock('@/lib/server/call/livekit', () => ({
    closeCallRoom: m.closeRoom,
    isCallConfigured: m.configured,
    callPresence: vi.fn(),
}));
vi.mock('@/lib/server/sessions/events', () => ({
    announceSessionChange: m.announce,
}));
vi.mock('@/lib/server/sessions/summary-store', () => ({
    buildAndStoreSummary: m.buildSummary,
}));
vi.mock('@/lib/server/sessions/start-state', () => ({
    readStartState: m.readStartState,
}));

import { endGameSession, startGameSession } from '../service';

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

beforeEach(() => {
    vi.clearAllMocks();
    m.configured.mockReturnValue(true);
    m.closeRoom.mockResolvedValue(undefined);
    m.count.mockResolvedValue(0);
    m.updateMany.mockResolvedValue({ count: 1 });
    m.buildSummary.mockResolvedValue(null);
    m.readStartState.mockResolvedValue({ quests: [], playedSections: [] });
    m.create.mockImplementation(async ({ data }) =>
        row({ id: 's2', ...data })
    );
});

describe('startGameSession', () => {
    it('ends the active session as replaced, builds its summary once, then stores start state and starter', async () => {
        m.findFirst
            .mockResolvedValueOnce({ id: 's1' })
            .mockResolvedValueOnce(row({ endedAt: new Date(1) }));

        const created = await startGameSession('c1', {
            name: 'New',
            byUserId: 'u1',
        });

        expect(m.updateMany).toHaveBeenCalledWith({
            where: { id: 's1', campaignId: 'c1', endedAt: null },
            data: { endedAt: expect.any(Date), endReason: 'replaced' },
        });
        expect(m.buildSummary).toHaveBeenCalledTimes(1);
        expect(m.buildSummary).toHaveBeenCalledWith('s1');
        expect(m.create.mock.calls[0][0].data).toMatchObject({
            startState: { quests: [], playedSections: [] },
            startedById: 'u1',
        });
        expect(created.id).toBe('s2');
        expect(m.announce).toHaveBeenCalledWith('c1', {
            sessionId: 's2',
            active: true,
        });
    });

    it('skips the end step when nothing is active', async () => {
        m.findFirst.mockResolvedValueOnce(null);

        await startGameSession('c1', { name: 'New', byUserId: null });

        expect(m.updateMany).not.toHaveBeenCalled();
        expect(m.buildSummary).not.toHaveBeenCalled();
        expect(m.create.mock.calls[0][0].data.startedById).toBeNull();
    });

    it('maps a concurrent start (unique active index) to the conflict error', async () => {
        m.findFirst.mockResolvedValueOnce(null);
        m.create.mockRejectedValue(
            new Prisma.PrismaClientKnownRequestError('dup', {
                code: 'P2002',
                clientVersion: 'x',
            })
        );

        await expect(
            startGameSession('c1', { name: 'New', byUserId: 'u1' })
        ).rejects.toMatchObject({ code: API_ERRORS.WORLD_SESSION_CONFLICT });
        expect(m.announce).not.toHaveBeenCalled();
    });
});

describe('endGameSession', () => {
    it('a second end returns the row unchanged without a new summary or publish', async () => {
        m.updateMany.mockResolvedValue({ count: 0 });
        m.findFirst.mockResolvedValue(
            row({ endedAt: new Date(1), endReason: 'dm' })
        );

        const res = await endGameSession('c1', 's1', 'dm');

        expect(res).toMatchObject({ id: 's1', active: false });
        expect(m.buildSummary).not.toHaveBeenCalled();
        expect(m.announce).not.toHaveBeenCalled();
        expect(m.closeRoom).not.toHaveBeenCalled();
    });

    it('closes the call room once when the end wins the claim', async () => {
        m.findFirst.mockResolvedValue(row({ endedAt: new Date(1) }));

        await endGameSession('c1', 's1', 'dm');

        expect(m.closeRoom).toHaveBeenCalledOnce();
        expect(m.closeRoom).toHaveBeenCalledWith('s1');
    });

    it('leaves the call alone when it is not configured', async () => {
        m.configured.mockReturnValue(false);
        m.findFirst.mockResolvedValue(row({ endedAt: new Date(1) }));

        await endGameSession('c1', 's1', 'dm');

        expect(m.closeRoom).not.toHaveBeenCalled();
    });

    it('still ends and publishes when the summary builder throws', async () => {
        const log = vi.spyOn(logger, 'error').mockImplementation(() => {});

        m.buildSummary.mockRejectedValue(new Error('boom'));
        m.findFirst.mockResolvedValue(row({ endedAt: new Date(1) }));

        const res = await endGameSession('c1', 's1', 'idle');

        await vi.waitFor(() => expect(log).toHaveBeenCalled());

        expect(res.active).toBe(false);
        expect(log).toHaveBeenCalledWith(
            '[sessions] summary failed',
            { sessionId: 's1' },
            expect.any(Error)
        );
        expect(m.announce).toHaveBeenCalledWith('c1', {
            sessionId: 's1',
            active: false,
        });
    });

    it('uses the given endedAt', async () => {
        const endedAt = new Date(5);

        m.findFirst.mockResolvedValue(row({ endedAt }));

        await endGameSession('c1', 's1', 'idle', { endedAt });

        expect(m.updateMany.mock.calls[0][0].data).toEqual({
            endedAt,
            endReason: 'idle',
        });
    });

    it('throws not found for a session of another campaign', async () => {
        m.findFirst.mockResolvedValue(null);

        await expect(endGameSession('c1', 'x', 'dm')).rejects.toMatchObject({
            code: API_ERRORS.WORLD_SESSION_NOT_FOUND,
        });
    });
});
