import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';

const db = {
    playerNotification: { findMany: vi.fn() },
};

const requireAuth = vi.fn();

fakeModule('@/lib/db', () => ({ prisma: db }));
fakeModule('@/lib/utils/api/api-auth', () => ({ requireAuth }));

import { GET } from '../route';

import { NOTIFICATIONS_LIST_LIMIT } from '@/lib/constants/platform/notifications';

const row = (id: string, campaignId: string, name: string) => ({
    id,
    type: 'item',
    refId: `r-${id}`,
    href: `/campaigns/${campaignId}/character`,
    createdAt: new Date('2026-11-01T00:00:00Z'),
    campaignId,
    campaign: { name },
});

describe('GET /api/notifications', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        requireAuth.mockResolvedValue({ userId: 'u1' });
    });

    it('returns unread rows of the user from all campaigns with the campaign name', async () => {
        db.playerNotification.findMany.mockResolvedValue([
            row('n1', 'c1', 'Alpha'),
            row('n2', 'c2', 'Beta'),
        ]);

        const res = await GET();

        expect(await res.json()).toEqual([
            expect.objectContaining({
                id: 'n1',
                campaignId: 'c1',
                campaignName: 'Alpha',
                createdAt: '2026-11-01T00:00:00.000Z',
            }),
            expect.objectContaining({ id: 'n2', campaignName: 'Beta' }),
        ]);
        expect(db.playerNotification.findMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: {
                    userId: 'u1',
                    readAt: null,
                    campaign: { members: { some: { userId: 'u1' } } },
                },
                orderBy: { createdAt: 'desc' },
                take: NOTIFICATIONS_LIST_LIMIT,
            })
        );
    });

    it('rejects an unauthenticated request', async () => {
        requireAuth.mockResolvedValue(
            NextResponse.json({ error: 'x' }, { status: 401 })
        );

        const res = await GET();

        expect(res.status).toBe(401);
        expect(db.playerNotification.findMany).not.toHaveBeenCalled();
    });
});
