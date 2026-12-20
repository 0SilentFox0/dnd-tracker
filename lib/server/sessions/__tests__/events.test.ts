import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SESSION_CHANGED_EVENT } from '@/lib/pusher/channels';

const m = vi.hoisted(() => ({ findMany: vi.fn(), publishToUsers: vi.fn() }));

vi.mock('@/lib/db', () => ({
    prisma: { campaignMember: { findMany: m.findMany } },
}));
vi.mock('@/lib/server/notifications/publish-to-users', () => ({
    publishToUsers: m.publishToUsers,
}));
vi.mock('@/lib/server/world/world-events', () => ({
    publishWorldChanged: vi.fn(),
}));

import { publishSessionChanged } from '../events';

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
