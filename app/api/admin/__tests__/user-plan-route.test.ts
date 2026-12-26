import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    requireAdmin: vi.fn(),
    findUser: vi.fn(),
    log: vi.fn(),
    setGrant: vi.fn(),
    revokeGrant: vi.fn(),
}));

vi.mock('@/lib/utils/api/access/require-platform-admin', () => ({
    requirePlatformAdmin: m.requireAdmin,
}));
vi.mock('@/lib/db', () => ({ prisma: { user: { findUnique: m.findUser } } }));
vi.mock('@/lib/server/admin/admin-actions', () => ({ logAdminAction: m.log }));
vi.mock('@/lib/server/billing/grants', () => ({
    setPlanGrant: m.setGrant,
    revokePlanGrant: m.revokeGrant,
}));

import { DELETE, PUT } from '@/app/api/admin/users/[id]/plan/route';

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

const req = (method: string, body?: unknown) =>
    new Request('http://localhost/api/admin/users/u1/plan', {
        method,
        body: body === undefined ? undefined : JSON.stringify(body),
    });

const FUTURE = '2999-03-01';

describe('admin plan grant route', () => {
    beforeEach(() => {
        Object.values(m).forEach((f) => f.mockReset());
        m.requireAdmin.mockResolvedValue({ userId: 'owner' });
        m.findUser.mockResolvedValue({ id: 'u1', email: 'u1@example.test' });
    });

    it('is 404 for a non-admin', async () => {
        m.requireAdmin.mockResolvedValue(
            NextResponse.json({ error: 'nf' }, { status: 404 })
        );

        expect((await PUT(req('PUT', { plan: 'legend' }), ctx('u1'))).status).toBe(404);
        expect((await DELETE(req('DELETE'), ctx('u1'))).status).toBe(404);
        expect(m.setGrant).not.toHaveBeenCalled();
    });

    it('rejects self grants', async () => {
        const res = await PUT(req('PUT', { plan: 'legend' }), ctx('owner'));

        expect(res.status).toBe(400);
        expect(m.setGrant).not.toHaveBeenCalled();
    });

    it.each([
        { plan: 'free' },
        { plan: 'gold' },
        { plan: 'hero', expiresAt: 'nonsense' },
        { plan: 'hero', expiresAt: '2000-01-01' },
        { plan: 'hero', note: 'x'.repeat(201) },
    ])('rejects invalid body %j', async (body) => {
        const res = await PUT(req('PUT', body), ctx('u1'));

        expect(res.status).toBe(400);
        expect(m.setGrant).not.toHaveBeenCalled();
    });

    it('grants forever and logs', async () => {
        const res = await PUT(req('PUT', { plan: 'legend' }), ctx('u1'));

        expect(res.status).toBe(200);
        expect(m.setGrant).toHaveBeenCalledWith('u1', 'owner', {
            plan: 'legend',
            expiresAt: null,
            note: null,
        });
        expect(m.log).toHaveBeenCalledWith({
            adminUserId: 'owner',
            action: 'plan_grant',
            targetUserId: 'u1',
            meta: { plan: 'legend', expiresAt: null },
        });
    });

    it('treats a date-only expiry as the end of that day (UTC)', async () => {
        await PUT(
            req('PUT', { plan: 'hero', expiresAt: FUTURE, note: ' friend ' }),
            ctx('u1')
        );

        expect(m.setGrant).toHaveBeenCalledWith('u1', 'owner', {
            plan: 'hero',
            expiresAt: new Date(`${FUTURE}T23:59:59.999Z`),
            note: 'friend',
        });
    });

    it('accepts null expiresAt', async () => {
        const res = await PUT(
            req('PUT', { plan: 'hero', expiresAt: null }),
            ctx('u1')
        );

        expect(res.status).toBe(200);
    });

    it('revokes and logs', async () => {
        const res = await DELETE(req('DELETE'), ctx('u1'));

        expect(res.status).toBe(200);
        expect(m.revokeGrant).toHaveBeenCalledWith('u1');
        expect(m.log).toHaveBeenCalledWith({
            adminUserId: 'owner',
            action: 'plan_revoke',
            targetUserId: 'u1',
            meta: undefined,
        });
    });
});
