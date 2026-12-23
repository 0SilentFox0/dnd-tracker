import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SESSION_CHANGED_EVENT } from '@/lib/pusher/channels';

const m = vi.hoisted(() => ({
    findMany: vi.fn(),
    publishToUsers: vi.fn(),
    publishWorldChanged: vi.fn(),
}));

vi.mock('next/server', () => ({ after: (cb: () => unknown) => void cb() }));

vi.mock('@/lib/db', () => ({
    prisma: { campaignMember: { findMany: m.findMany } },
}));
vi.mock('@/lib/server/notifications/publish-to-users', () => ({
    publishToUsers: m.publishToUsers,
}));
vi.mock('@/lib/server/world/world-events', () => ({
    publishWorldChanged: m.publishWorldChanged,
}));

import { announceSessionChange, publishSessionChanged } from '../events';

beforeEach(() => vi.clearAllMocks());

describe('publishSessionChanged', () => {
    it('sends the event to every campaign member', async () => {
        m.findMany.mockResolvedValue([{ userId: 'a' }, { userId: 'b' }]);

        await publishSessionChanged('c1', { sessionId: 's1', active: true });

        expect(m.findMany).toHaveBeenCalledWith({
            where: { campaignId: 'c1' },
            select: { userId: true },
        });
        expect(m.publishToUsers).toHaveBeenCalledWith(
            ['a', 'b'],
            SESSION_CHANGED_EVENT,
            { campaignId: 'c1', sessionId: 's1', active: true },
            { action: 'session changed' }
        );
    });
});

describe('announceSessionChange', () => {
    it('tells the world only that a session changed', () => {
        m.findMany.mockResolvedValue([]);

        announceSessionChange('c1', { sessionId: 's1', active: false });

        expect(m.publishWorldChanged).toHaveBeenCalledExactlyOnceWith(
            'c1',
            null,
            { kind: 'session' }
        );
    });
});
