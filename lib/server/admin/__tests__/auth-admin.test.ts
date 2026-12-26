import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    queryRaw: vi.fn(),
    executeRaw: vi.fn(),
    createAdminClient: vi.fn(),
    revokeTokens: vi.fn(),
    findToken: vi.fn(),
    terminate: vi.fn(),
}));

vi.mock('@/lib/server/pusher/terminate-user', () => ({
    terminateUserSockets: m.terminate,
}));

vi.mock('@/lib/db', () => ({
    prisma: {
        $queryRaw: m.queryRaw,
        $executeRaw: m.executeRaw,
        apiToken: { updateMany: m.revokeTokens, findUnique: m.findToken },
        campaignMember: { findMany: async () => [{ role: 'dm' }] },
        user: { findUnique: async () => ({ locale: 'en' }) },
    },
}));
vi.mock('@/lib/supabase/admin', () => ({
    createAdminClient: m.createAdminClient,
}));

import {
    AdminAuthUnavailableError,
    banUser,
    signOutUser,
    unbanUser,
} from '@/lib/server/admin/auth-admin';
import { verifyBearer } from '@/lib/utils/api/access/actor';

const client = (error: unknown = null) => {
    const updateUserById = vi.fn().mockResolvedValue({ error });

    return { updateUserById, client: { auth: { admin: { updateUserById } } } };
};

describe('auth-admin', () => {
    beforeEach(() => {
        Object.values(m).forEach((f) => f.mockReset());
        m.queryRaw.mockResolvedValue([{ ok: true }]);
        m.revokeTokens.mockResolvedValue({ count: 0 });
    });

    it('ban sets ban_duration and drops sessions', async () => {
        const c = client();

        await banUser('u1', 168, { client: c.client });

        expect(c.updateUserById).toHaveBeenCalledWith('u1', {
            ban_duration: '168h',
        });
        expect(m.executeRaw).toHaveBeenCalledTimes(1);
    });

    it('ban closes the live connections of the user', async () => {
        await banUser('u1', 24, { client: client().client });

        expect(m.terminate).toHaveBeenCalledExactlyOnceWith('u1', {
            action: 'ban',
        });
    });

    it('ban survives a failed sign-out and reports it', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

        m.executeRaw.mockRejectedValue(new Error('denied'));

        const c = client();

        await expect(banUser('u1', 24, { client: c.client })).resolves.toEqual({
            signedOut: false,
            tokensRevoked: true,
        });
        warn.mockRestore();
    });

    it('ban survives a failed token revocation and reports it', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

        m.revokeTokens.mockRejectedValue(new Error('db down'));

        const c = client();

        await expect(banUser('u1', 24, { client: c.client })).resolves.toEqual({
            signedOut: true,
            tokensRevoked: false,
        });
        expect(c.updateUserById).toHaveBeenCalledTimes(1);
        expect(warn).toHaveBeenCalledTimes(1);
        warn.mockRestore();
    });

    it('a banned user token answers 401 and unban does not restore it', async () => {
        const token = {
            id: 't1',
            campaignId: 'c1',
            userId: 'u1',
            revokedAt: null as Date | null,
            expiresAt: null,
            scopes: ['content:read'],
            campaign: { demoOwnerId: null },
        };

        m.findToken.mockImplementation(async () => ({ ...token }));
        m.revokeTokens.mockImplementation(async ({ where, data }) => {
            if (where.userId !== token.userId || token.revokedAt)
                return { count: 0 };

            Object.assign(token, data);

            return { count: 1 };
        });

        const c = client();

        expect(await verifyBearer('dndt_x', 'c1')).toMatchObject({
            tokenId: 't1',
        });

        await expect(banUser('u1', 24, { client: c.client })).resolves.toEqual({
            signedOut: true,
            tokensRevoked: true,
        });
        expect(m.revokeTokens).toHaveBeenLastCalledWith({
            where: { userId: 'u1', revokedAt: null },
            data: { revokedAt: expect.any(Date) },
        });
        expect(await verifyBearer('dndt_x', 'c1')).toMatchObject({
            status: 401,
        });

        await unbanUser('u1', { client: c.client });

        expect(await verifyBearer('dndt_x', 'c1')).toMatchObject({
            status: 401,
        });
    });

    it('unban clears the ban', async () => {
        const c = client();

        await unbanUser('u1', { client: c.client });

        expect(c.updateUserById).toHaveBeenCalledWith('u1', {
            ban_duration: 'none',
        });
    });

    it('a Supabase error becomes AdminAuthUnavailableError and skips sign-out', async () => {
        const c = client({ message: 'x' });

        await expect(
            banUser('u1', 24, { client: c.client })
        ).rejects.toBeInstanceOf(AdminAuthUnavailableError);
        expect(m.executeRaw).not.toHaveBeenCalled();
        expect(m.revokeTokens).not.toHaveBeenCalled();
    });

    it('missing env becomes AdminAuthUnavailableError', async () => {
        m.createAdminClient.mockImplementation(() => {
            throw new Error('Missing env');
        });

        await expect(unbanUser('u1')).rejects.toBeInstanceOf(
            AdminAuthUnavailableError
        );
    });

    it('signOut is a no-op without auth.sessions', async () => {
        m.queryRaw.mockResolvedValue([{ ok: false }]);

        await expect(signOutUser('u1')).resolves.toBeUndefined();
        expect(m.executeRaw).not.toHaveBeenCalled();
    });
});
