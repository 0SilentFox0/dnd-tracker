import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
    playerNotification: { updateMany: vi.fn() },
}));

const requireAuth = vi.hoisted(() => vi.fn());

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/utils/api/api-auth', () => ({ requireAuth }));

import { POST } from '../route';

const post = (body: unknown) =>
    POST(
        new Request('http://x', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        })
    );

describe('POST /api/notifications/read', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        requireAuth.mockResolvedValue({ userId: 'u1' });
        db.playerNotification.updateMany.mockResolvedValue({ count: 2 });
    });

    it('marks only the given ids of the current user', async () => {
        const res = await post({ ids: ['n1', 'n2'] });

        expect(await res.json()).toEqual({ count: 2 });

        const { where } = db.playerNotification.updateMany.mock.calls[0][0];

        expect(where).toEqual({
            userId: 'u1',
            readAt: null,
            id: { in: ['n1', 'n2'] },
        });
    });

    it('marks every unread row of the user with all', async () => {
        await post({ all: true });

        const { where } = db.playerNotification.updateMany.mock.calls[0][0];

        expect(where).toEqual({ userId: 'u1', readAt: null });
    });

    it('rejects an empty body', async () => {
        const res = await post({});

        expect(res.status).toBe(400);
        expect(db.playerNotification.updateMany).not.toHaveBeenCalled();
    });

    it('rejects an unauthenticated request', async () => {
        requireAuth.mockResolvedValue(
            NextResponse.json({ error: 'x' }, { status: 401 })
        );

        expect((await post({ all: true })).status).toBe(401);
        expect(db.playerNotification.updateMany).not.toHaveBeenCalled();
    });
});
