import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    findMember: vi.fn(),
    deleteMany: vi.fn(),
    findMembers: vi.fn(),
    findSession: vi.fn(),
    remove: vi.fn(),
    warn: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({
    prisma: {
        campaignMember: {
            findUnique: m.findMember,
            deleteMany: m.deleteMany,
            findMany: m.findMembers,
        },
        campaign: { update: vi.fn() },
        worldSession: { findFirst: m.findSession },
    },
}));
vi.mock('@/lib/cache/campaign-list', () => ({ invalidateCampaignLists: vi.fn() }));
vi.mock('@/lib/server/content/access', () => ({ assertCan: vi.fn() }));
vi.mock('@/lib/server/content/write', () => ({
    withCampaignContentWrite: (_id: string, fn: () => unknown) => fn(),
}));
vi.mock('@/lib/server/content/write-context', () => ({
    afterContentCommit: (fn: () => unknown) => void fn(),
    currentContentWrite: () => undefined,
    outsideWriteScope: (fn: () => unknown) => fn(),
}));
vi.mock('@/lib/server/call/livekit', () => ({ removeParticipant: m.remove }));
vi.mock('@/lib/utils/common/logger', () => ({
    logger: { warn: m.warn, error: vi.fn(), info: vi.fn() },
}));
vi.mock('../shared', () => ({ need: () => ({}) }));

import { removeCampaignMember } from '../members';

import type { Actor } from '@/lib/utils/api/actor';

const actor = { campaignId: 'c1', userId: 'dm' } as unknown as Actor;

beforeEach(() => {
    vi.clearAllMocks();
    m.findMember.mockResolvedValue({ campaignId: 'c1', role: 'player', userId: 'u2' });
    m.deleteMany.mockResolvedValue({ count: 1 });
    m.findMembers.mockResolvedValue([]);
    m.remove.mockResolvedValue(undefined);
});

describe('removeCampaignMember call kick', () => {
    it('removes the participant from the active session room', async () => {
        m.findSession.mockResolvedValue({ id: 's1' });

        await removeCampaignMember(actor, 'm1');
        await vi.waitFor(() => expect(m.remove).toHaveBeenCalledWith('s1', 'u2'));
    });

    it('does nothing without an active session', async () => {
        m.findSession.mockResolvedValue(null);

        await removeCampaignMember(actor, 'm1');
        await new Promise((r) => setTimeout(r, 5));

        expect(m.remove).not.toHaveBeenCalled();
    });

    it('swallows a livekit failure and still succeeds', async () => {
        m.findSession.mockResolvedValue({ id: 's1' });
        m.remove.mockRejectedValue(new Error('down'));

        await expect(removeCampaignMember(actor, 'm1')).resolves.toEqual({
            success: true,
        });
        await vi.waitFor(() => expect(m.warn).toHaveBeenCalled());
    });
});
