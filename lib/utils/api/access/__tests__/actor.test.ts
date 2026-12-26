import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const checkRateLimit = vi.hoisted(() => vi.fn());

vi.mock('@/lib/server/billing/entitlements', async () =>
    (await import('@/lib/test/mock-entitlements')).entitlementsStub()
);
vi.mock('@/lib/utils/api/request/rate-limit', async (orig) => ({
    ...(await orig<typeof import('@/lib/utils/api/request/rate-limit')>()),
    checkRateLimit,
}));
vi.mock('@/lib/ai/mcp/api-tokens', async (orig) => ({
    ...(await orig<typeof import('@/lib/ai/mcp/api-tokens')>()),
    verifyApiToken: vi.fn(),
}));
vi.mock('@/lib/utils/api/api-auth', () => ({
    requireDM: vi.fn(async () => ({ userId: 'dm', isDM: true })),
    requireCampaignAccess: vi.fn(async () => ({ userId: 'p', isDM: false })),
}));

import { verifyApiToken } from '@/lib/ai/mcp/api-tokens';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { AI_RATE_LIMITS } from '@/lib/constants/platform/ai';
import { getCampaignPlan } from '@/lib/server/billing/entitlements';
import { resolveActor } from '@/lib/utils/api/access/actor';
import * as apiAuth from '@/lib/utils/api/api-auth';

const withBearer = (value: string) =>
    new Request('http://x', {
        headers: { authorization: value, cookie: 'sb=session' },
    });

const token = (scopes: string[], campaignId = 'c1') =>
    vi
        .mocked(verifyApiToken)
        .mockResolvedValue({
            id: 't1',
            campaignId,
            userId: 'dm',
            scopes,
        } as never);

const status = (r: unknown) => (r instanceof NextResponse ? r.status : 200);

const ALLOWED = { allowed: true, count: 1, limit: 1, retryAfterSeconds: 0 };

const DENIED = { allowed: false, count: 2, limit: 1, retryAfterSeconds: 7 };

beforeEach(() => {
    vi.clearAllMocks();
    checkRateLimit.mockReset().mockResolvedValue(ALLOWED);
});

describe('resolveActor', () => {

    it('без заголовка — сесія учасника', async () => {
        expect(
            await resolveActor(new Request('http://x'), 'c1', {
                access: 'member',
                scope: 'content:read',
            })
        ).toEqual({
            campaignId: 'c1',
            userId: 'p',
            isDM: false,
            via: 'session',
            scopes: null,
        });
        expect(verifyApiToken).not.toHaveBeenCalled();
    });

    it('токен з правом — актор ДМ через токен, cookie не читається', async () => {
        token(['content:write']);
        expect(
            await resolveActor(withBearer('Bearer dndt_x'), 'c1', {
                access: 'dm',
                scope: 'content:read',
            })
        ).toEqual({
            campaignId: 'c1',
            userId: 'dm',
            isDM: true,
            via: 'token',
            scopes: ['content:write'],
        });
        expect(apiAuth.requireDM).not.toHaveBeenCalled();
        expect(apiAuth.requireCampaignAccess).not.toHaveBeenCalled();
    });

    it('недійсний або відкликаний токен із cookie — 401 без відкату до сесії', async () => {
        vi.mocked(verifyApiToken).mockResolvedValue(null);
        expect(
            status(
                await resolveActor(withBearer('Bearer dndt_bad'), 'c1', {
                    access: 'member',
                    scope: 'content:read',
                })
            )
        ).toBe(401);
        expect(apiAuth.requireCampaignAccess).not.toHaveBeenCalled();
    });

    it('прострочений токен — 401 без відкату до сесії', async () => {
        vi.mocked(verifyApiToken).mockResolvedValue('expired');

        const res = await resolveActor(withBearer('Bearer dndt_old'), 'c1', {
            access: 'member',
            scope: 'content:read',
        });

        expect(status(res)).toBe(401);
        expect(apiAuth.requireCampaignAccess).not.toHaveBeenCalled();
    });

    it.each(['Bearer', 'Bearer   ', 'Basic abc'])(
        'заголовок «%s» — 401',
        async (value) => {
            vi.mocked(verifyApiToken).mockResolvedValue(null);
            expect(
                status(
                    await resolveActor(withBearer(value), 'c1', {
                        access: 'member',
                        scope: 'content:read',
                    })
                )
            ).toBe(401);
            expect(verifyApiToken).not.toHaveBeenCalled();
            expect(apiAuth.requireCampaignAccess).not.toHaveBeenCalled();
        }
    );

    it('немає scope — 403', async () => {
        token(['ai']);
        expect(
            status(
                await resolveActor(withBearer('Bearer dndt_x'), 'c1', {
                    access: 'member',
                    scope: 'content:read',
                })
            )
        ).toBe(403);
    });

    it('лише читання на запис — 403', async () => {
        token(['content:read']);
        expect(
            status(
                await resolveActor(withBearer('Bearer dndt_x'), 'c1', {
                    access: 'dm',
                    scope: 'content:write',
                })
            )
        ).toBe(403);
    });

    it('токен іншої кампанії — 403', async () => {
        token(['content:write'], 'other');
        expect(
            status(
                await resolveActor(withBearer('Bearer dndt_x'), 'c1', {
                    access: 'dm',
                    scope: 'content:read',
                })
            )
        ).toBe(403);
    });

    it('sessionOnly з токеном — 403', async () => {
        token(['content:write']);
        expect(
            status(
                await resolveActor(withBearer('Bearer dndt_x'), 'c1', {
                    access: 'dm',
                    scope: 'content:write',
                    sessionOnly: true,
                })
            )
        ).toBe(403);
    });
});

describe('resolveActor: plan and limits of an API token', () => {
    const readContent = (req: Request) =>
        resolveActor(req, 'c1', { access: 'member', scope: 'content:read' });

    it('a DM plan without mcpTokens is refused before any limit is spent', async () => {
        token(['content:read']);
        vi.mocked(getCampaignPlan).mockResolvedValueOnce('hero');

        const res = await readContent(withBearer('Bearer dndt_x'));

        expect(status(res)).toBe(403);
        expect(await (res as NextResponse).json()).toMatchObject({
            errorKey: API_ERRORS.PLAN_FEATURE,
        });
        expect(getCampaignPlan).toHaveBeenCalledWith('c1');
        expect(checkRateLimit).not.toHaveBeenCalled();
    });

    it('every request, reads included, spends the token and the campaign limits shared with MCP', async () => {
        token(['content:read']);

        expect(status(await readContent(withBearer('Bearer dndt_x')))).toBe(200);
        expect(checkRateLimit.mock.calls.map(([input]) => input)).toEqual([
            expect.objectContaining({
                userId: 't1',
                scope: 'mcp',
                ...AI_RATE_LIMITS.mcp,
            }),
            expect.objectContaining({
                userId: 'c1',
                scope: 'mcp-campaign',
                ...AI_RATE_LIMITS.mcpCampaign,
            }),
        ]);
    });

    it.each(['mcp', 'mcp-campaign'])('429 over the %s limit', async (scope) => {
        token(['content:read']);
        checkRateLimit.mockImplementation(async (input: { scope: string }) =>
            input.scope === scope ? DENIED : ALLOWED
        );

        const res = await readContent(withBearer('Bearer dndt_x'));

        expect(status(res)).toBe(429);
        expect((res as NextResponse).headers.get('Retry-After')).toBe('7');
    });

    it('a cookie session is neither limited nor checked for the plan', async () => {
        await readContent(new Request('http://x'));

        expect(getCampaignPlan).not.toHaveBeenCalled();
        expect(checkRateLimit).not.toHaveBeenCalled();
    });

    it('an invalid token stops before the plan and the limits', async () => {
        vi.mocked(verifyApiToken).mockResolvedValue(null);

        expect(status(await readContent(withBearer('Bearer dndt_x')))).toBe(401);
        expect(getCampaignPlan).not.toHaveBeenCalled();
        expect(checkRateLimit).not.toHaveBeenCalled();
    });
});
