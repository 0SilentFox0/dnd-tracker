import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

const h = vi.hoisted(() => ({
    admin: vi.fn(),
    findUser: vi.fn(),
    log: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
    prisma: { user: { findUnique: h.findUser } },
}));
vi.mock('@/lib/utils/api/access/require-platform-admin', () => ({
    requirePlatformAdmin: h.admin,
}));
vi.mock('@/lib/server/admin/admin-actions', () => ({ logAdminAction: h.log }));

import { AdminAuthUnavailableError } from '../auth-admin';
import { runUserAction } from '../run-user-action';

import { API_ERRORS } from '@/lib/constants/api-errors';

const target = { id: 'u2', email: 'u2@test.invalid' };

const run = vi.fn();

const act = (id = 'u2') =>
    runUserAction({ params: Promise.resolve({ id }), action: 'ban' }, run);

const grant = (body: string) =>
    runUserAction(
        {
            params: Promise.resolve({ id: 'u2' }),
            action: 'plan_grant',
            request: new Request('http://x', { method: 'POST', body }),
            schema: z.object({ plan: z.enum(['hero']) }),
        },
        run
    );

beforeEach(() => {
    vi.resetAllMocks();
    h.admin.mockResolvedValue({ userId: 'admin' });
    h.findUser.mockResolvedValue(target);
});

describe('runUserAction refuses before the action runs', () => {
    it.each([
        [
            'not an admin',
            404,
            () =>
                h.admin.mockResolvedValue(
                    NextResponse.json({ error: 'x' }, { status: 404 })
                ),
            () => act(),
        ],
        ['the admin themself', 400, () => {}, () => act('admin')],
        [
            'an unknown user',
            404,
            () => h.findUser.mockResolvedValue(null),
            () => act(),
        ],
        ['a malformed body', 400, () => {}, () => grant('{oops')],
        ['an invalid body', 400, () => {}, () => grant('{"plan":"gold"}')],
    ])('%s: %i', async (_name, status, arrange, call) => {
        arrange();

        expect((await call()).status).toBe(status);
        expect(run).not.toHaveBeenCalled();
        expect(h.log).not.toHaveBeenCalled();
    });
});

describe('runUserAction', () => {
    it('runs with the parsed body and records who did what', async () => {
        run.mockResolvedValue({ plan: 'hero' });

        const res = await grant('{"plan":"hero"}');

        expect(res.status).toBe(200);
        expect(run).toHaveBeenCalledExactlyOnceWith(
            target,
            { plan: 'hero' },
            { adminUserId: 'admin' }
        );
        expect(h.log).toHaveBeenCalledExactlyOnceWith({
            adminUserId: 'admin',
            action: 'plan_grant',
            targetUserId: 'u2',
            meta: { plan: 'hero' },
        });
    });

    it('records nothing when the action itself refuses', async () => {
        run.mockResolvedValue(NextResponse.json({}, { status: 409 }));

        expect((await act()).status).toBe(409);
        expect(h.log).not.toHaveBeenCalled();
    });

    it.each([
        [503, new AdminAuthUnavailableError(), API_ERRORS.ADMIN_AUTH_UNAVAILABLE],
        [500, new Error('boom'), undefined],
    ])('answers %i for a failed action', async (status, error, text) => {
        run.mockRejectedValue(error);

        const res = await act();

        expect(res.status).toBe(status);

        const body = await res.json();

        if (text) expect(body.error).toBe(text);

        expect(JSON.stringify(body)).not.toContain('boom');
        expect(h.log).not.toHaveBeenCalled();
    });
});
