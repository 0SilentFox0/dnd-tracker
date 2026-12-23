import {
    AuthApiError,
    AuthRetryableFetchError,
    AuthSessionMissingError,
} from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    getUser: vi.fn(),
    create: vi.fn(),
    updateMany: vi.fn(),
}));

vi.mock('@/lib/server/billing/entitlements', async () =>
    (await import('@/lib/test/mock-entitlements')).entitlementsStub()
);
vi.mock('@/lib/supabase/server', () => ({
    createClient: async () => ({
        auth: {
            getClaims: async () => ({ data: { claims: { sub: 'u1' } } }),
            getUser: m.getUser,
        },
    }),
}));
vi.mock('@/lib/db', () => {
    const row = {
        id: 't1',
        name: 'n',
        prefix: 'dndt_ab',
        scopes: ['content:read'],
        executionMode: 'review',
        lastUsedAt: null,
        expiresAt: null,
        createdAt: new Date('2026-01-01T00:00:00Z'),
    };

    const prisma = {
        campaign: {
            findUnique: async () => ({
                id: 'c1',
                kind: 'campaign',
                maxLevel: 20,
                rules: { system: { key: 'homm' } },
                allowPlayerEdit: false,
                demoOwnerId: null,
                members: [{ userId: 'u1', role: 'dm' }],
            }),
        },
        apiToken: {
            findFirst: async () => row,
            updateMany: m.updateMany,
            create: m.create.mockResolvedValue(row),
        },
        $transaction: async (fn: (tx: unknown) => unknown) => fn(prisma),
    };

    return { prisma };
});

import { POST as rotate } from '../[tokenId]/rotate/route';
import { POST as create } from '../route';

const request = () =>
    new Request('http://x', {
        method: 'POST',
        body: JSON.stringify({ name: 'n', scopes: ['content:read'] }),
    });

const params = Promise.resolve({ id: 'c1', tokenId: 't1' });

const calls = [
    ['create', () => create(request(), { params })],
    ['rotate', () => rotate(request(), { params })],
] as const;

const refused = (error: unknown) => ({ data: { user: null }, error });

describe.each(calls)('%s checks the user live', (_name, call) => {
    beforeEach(() => {
        m.getUser.mockReset();
        m.create.mockClear();
        m.updateMany.mockReset().mockResolvedValue({ count: 1 });
    });

    it.each([
        [
            'banned',
            refused(new AuthApiError('User is banned', 403, 'user_banned')),
        ],
        ['session deleted by the ban', refused(new AuthSessionMissingError())],
        [
            'banned but still served by Auth',
            {
                data: { user: { id: 'u1', banned_until: '2999-01-01' } },
                error: null,
            },
        ],
        ['another user', { data: { user: { id: 'u2' } }, error: null }],
    ])('401 and no token write: %s', async (_case, answer) => {
        m.getUser.mockResolvedValue(answer);

        expect((await call()).status).toBe(401);
        expect(m.create).not.toHaveBeenCalled();
        expect(m.updateMany).not.toHaveBeenCalled();
    });

    it.each([
        ['network', new AuthRetryableFetchError('down', 0)],
        ['gateway', new AuthRetryableFetchError('down', 503)],
        ['server', new AuthApiError('boom', 500, 'unexpected_failure')],
        ['rate limit', new AuthApiError('slow', 429, 'over_request_rate_limit')],
    ])('an Auth outage is 500 and no token write: %s', async (_case, error) => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});

        m.getUser.mockResolvedValue(refused(error));

        expect((await call()).status).toBe(500);
        expect(m.create).not.toHaveBeenCalled();
        expect(m.updateMany).not.toHaveBeenCalled();
        log.mockRestore();
    });

    it.each([undefined, '2020-01-01T00:00:00Z'])(
        'an active user gets a token (banned_until %s)',
        async (banned_until) => {
            m.getUser.mockResolvedValue({
                data: { user: { id: 'u1', banned_until } },
                error: null,
            });

            expect((await call()).status).toBe(201);
            expect(m.create).toHaveBeenCalledTimes(1);
        }
    );
});
