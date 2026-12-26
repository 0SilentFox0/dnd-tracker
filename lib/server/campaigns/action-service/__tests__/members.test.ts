import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    findMember: vi.fn(),
    deleteMany: vi.fn(),
    findMembers: vi.fn(),
    findSession: vi.fn(),
    remove: vi.fn(),
    warn: vi.fn(),
    updateMany: vi.fn(),
    findCampaign: vi.fn(),
    terminate: vi.fn(),
    countMembers: vi.fn(),
    plan: vi.fn(),
    assertLimit: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({
    prisma: {
        campaignMember: {
            findUnique: m.findMember,
            deleteMany: m.deleteMany,
            updateMany: m.updateMany,
            findMany: m.findMembers,
            count: m.countMembers,
        },
        campaign: { update: vi.fn(), findUnique: m.findCampaign },
        worldSession: { findFirst: m.findSession },
    },
}));
vi.mock('@/lib/server/billing/entitlements', () => ({
    getUserPlan: m.plan,
    assertLimit: m.assertLimit,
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
vi.mock('@/lib/server/pusher/terminate-user', () => ({
    terminateUserSockets: m.terminate,
}));
vi.mock('../shared', () => ({ need: () => ({}) }));

import { removeCampaignMember, setCampaignMemberRole } from '../members';

import type { Actor } from '@/lib/utils/api/access/actor';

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

describe('revoked access ends the Pusher connections', () => {
    beforeEach(() => {
        m.findSession.mockResolvedValue(null);
        m.findCampaign.mockResolvedValue({ dmUserId: 'dm' });
    });

    it('after a member is removed', async () => {
        await removeCampaignMember(actor, 'm1');

        expect(m.terminate).toHaveBeenCalledExactlyOnceWith(
            'u2',
            expect.objectContaining({ campaignId: 'c1' })
        );
    });

    it('not when the removal is refused', async () => {
        m.findMember.mockResolvedValue({
            campaignId: 'c1',
            role: 'dm',
            userId: 'u2',
        });

        await expect(removeCampaignMember(actor, 'm1')).rejects.toMatchObject({
            status: 400,
        });
        expect(m.terminate).not.toHaveBeenCalled();
    });

    it.each([
        ['dm', 'player', 1],
        ['player', 'player', 0],
        ['player', 'dm', 0],
    ] as const)('role %s -> %s: %i', async (from, to, times) => {
        m.findMember.mockResolvedValue({
            campaignId: 'c1',
            role: from,
            userId: 'u2',
        });

        await setCampaignMemberRole(actor, 'm1', to);

        expect(m.terminate).toHaveBeenCalledTimes(times);
    });
});

describe('a DM turned into a player takes a player seat', () => {
    beforeEach(() => {
        m.findCampaign.mockResolvedValue({ dmUserId: 'dm' });
        m.findMember.mockResolvedValue({
            campaignId: 'c1',
            role: 'dm',
            userId: 'u2',
        });
        m.countMembers.mockResolvedValue(6);
        m.plan.mockResolvedValue('free');
    });

    it('is checked against the plan of the owner', async () => {
        const full = new Error('plan limit');

        m.assertLimit.mockImplementationOnce(() => {
            throw full;
        });

        await expect(
            setCampaignMemberRole(actor, 'm1', 'player')
        ).rejects.toBe(full);
        expect(m.plan).toHaveBeenCalledWith('dm');
        expect(m.assertLimit).toHaveBeenCalledWith('free', 'players', 6);
        expect(m.updateMany).not.toHaveBeenCalled();
    });

    it.each([
        ['player', 'player'],
        ['player', 'dm'],
    ] as const)('%s -> %s takes none', async (from, to) => {
        m.findMember.mockResolvedValue({
            campaignId: 'c1',
            role: from,
            userId: 'u2',
        });

        await setCampaignMemberRole(actor, 'm1', to);

        expect(m.assertLimit).not.toHaveBeenCalled();
    });
});
