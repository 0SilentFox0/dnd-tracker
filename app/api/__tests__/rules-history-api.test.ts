import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ findMany: vi.fn(async () => []) }));

vi.mock('@/lib/db', () => ({
    prisma: {
        campaign: { findUnique: async () => ({ rules: {} }) },
        campaignRulesVersion: { findMany: h.findMany },
    },
}));
vi.mock('@/lib/utils/api/api-auth', () => ({
    requireDM: vi.fn(),
    requireCampaignAccess: vi.fn(),
}));
vi.mock('@/lib/ai/mcp/api-tokens', () => ({
    verifyApiToken: async () => ({
        tokenId: 't',
        campaignId: 'c1',
        userId: 'u',
        scopes: ['content:read', 'content:write'],
        locale: 'uk',
    }),
}));
vi.mock('@/lib/ai/mcp/token-admission', () => ({
    refuseToken: async () => null,
}));

import '@/lib/test/install-systems';
import { POST } from '@/app/api/campaigns/[id]/rules/versions/[number]/restore/route';
import { GET as PREVIEW } from '@/app/api/campaigns/[id]/rules/versions/[number]/route';
import { GET as LIST } from '@/app/api/campaigns/[id]/rules/versions/route';
import { requireDM } from '@/lib/utils/api/api-auth';

const ctx = { params: Promise.resolve({ id: 'c1', number: '1' }) };

const call = (
    handler: typeof LIST,
    method: string,
    headers: Record<string, string> = {}
) =>
    handler(
        new Request('http://x', {
            method,
            headers,
            ...(method === 'POST' && {
                body: JSON.stringify({ expected: 'x' }),
            }),
        }),
        ctx
    );

const ROUTES = [
    ['list', LIST, 'GET'],
    ['preview', PREVIEW, 'GET'],
    ['restore', POST, 'POST'],
] as const;

describe('rules history API', () => {
    beforeEach(() => vi.clearAllMocks());

    it.each(ROUTES)('%s: a player gets 403', async (_, handler, method) => {
        vi.mocked(requireDM).mockResolvedValue(
            NextResponse.json({ error: 'no' }, { status: 403 })
        );

        expect((await call(handler, method)).status).toBe(403);
    });

    it.each(ROUTES)('%s: a token gets 403', async (_, handler, method) => {
        const res = await call(handler, method, {
            authorization: 'Bearer dndt_x',
        });

        expect(res.status).toBe(403);
        expect(h.findMany).not.toHaveBeenCalled();
    });

    it('the list never reads the rules of the versions', async () => {
        vi.mocked(requireDM).mockResolvedValue({ userId: 'u' } as never);

        expect((await call(LIST, 'GET')).status).toBe(200);

        const [[query]] = h.findMany.mock.calls as unknown as [
            [{ select: Record<string, unknown> }],
        ];

        expect(query.select).not.toHaveProperty('rules');
    });
});
