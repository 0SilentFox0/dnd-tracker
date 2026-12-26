import { beforeEach, describe, expect, it, vi } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { getCampaignPlan } from '@/lib/server/billing/entitlements';

const hoisted = vi.hoisted(() => ({
    session: vi.fn(),
    findCampaign: vi.fn(),
    createApiToken: vi.fn(),
    rotateApiToken: vi.fn(),
}));

vi.mock('@/lib/server/billing/entitlements', async () =>
    (await import('@/lib/test/mock-entitlements')).entitlementsStub()
);
vi.mock('@/lib/supabase/server', () => ({
    createClient: async () => ({
        auth: {
            getUser: async () => ({
                data: { user: { id: 'u1' } },
                error: null,
            }),
        },
    }),
}));
vi.mock('@/lib/auth', () => ({ getSessionUserId: hoisted.session }));
vi.mock('@/lib/db', () => ({
    prisma: { campaign: { findUnique: hoisted.findCampaign } },
}));
vi.mock('@/lib/ai/mcp/api-tokens', () => ({
    createApiToken: hoisted.createApiToken,
    rotateApiToken: hoisted.rotateApiToken,
    listApiTokens: vi.fn(),
    revokeApiToken: vi.fn(),
}));

import {
    createApiTokenHandler,
    rotateApiTokenHandler,
} from '../token-handlers';

const found = (demoOwnerId: string | null) =>
    hoisted.findCampaign.mockResolvedValue({
        id: 'c1',
        kind: 'campaign',
        maxLevel: 20,
        rules: { system: { key: 'homm' } },
        allowPlayerEdit: false,
        demoOwnerId,
        members: [{ userId: 'u1', role: 'dm' }],
    });

const request = () =>
    new Request('http://x', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: 'n', scopes: ['content:read'] }),
    });

beforeEach(() => {
    vi.clearAllMocks();
    hoisted.session.mockResolvedValue('u1');
    hoisted.createApiToken.mockResolvedValue({ id: 't' });
    hoisted.rotateApiToken.mockResolvedValue({ id: 't2' });
});

describe('api token handlers on a demo copy', () => {
    it('create is refused with 403', async () => {
        found('u1');

        const res = await createApiTokenHandler(request(), 'c1');

        expect(res.status).toBe(403);
        expect(await res.json()).toMatchObject({
            error: API_ERRORS.DEMO_FEATURE_DISABLED,
        });
        expect(hoisted.createApiToken).not.toHaveBeenCalled();
    });

    it('rotate is refused with 403', async () => {
        found('u1');

        expect((await rotateApiTokenHandler('c1', 't')).status).toBe(403);
        expect(hoisted.rotateApiToken).not.toHaveBeenCalled();
    });

    it('create still works for an ordinary campaign', async () => {
        found(null);

        expect((await createApiTokenHandler(request(), 'c1')).status).toBe(201);
    });

    it('create and rotate need the mcpTokens feature of the DM plan', async () => {
        found(null);
        vi.mocked(getCampaignPlan).mockResolvedValue('hero');

        for (const res of [
            await createApiTokenHandler(request(), 'c1'),
            await rotateApiTokenHandler('c1', 't'),
        ]) {
            expect(res.status).toBe(403);
            expect(await res.json()).toMatchObject({
                errorKey: API_ERRORS.PLAN_FEATURE,
            });
        }
        expect(hoisted.createApiToken).not.toHaveBeenCalled();
        expect(hoisted.rotateApiToken).not.toHaveBeenCalled();
    });

    it('rejects an anonymous caller with 401', async () => {
        hoisted.session.mockResolvedValue(null);

        expect((await createApiTokenHandler(request(), 'c1')).status).toBe(401);
    });
});
