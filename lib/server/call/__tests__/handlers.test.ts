import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';

const m = vi.hoisted(() => ({
    requireCampaignAccess: vi.fn(),
    checkRateLimit: vi.fn(),
    configured: vi.fn(),
    createToken: vi.fn(),
    ensureRoom: vi.fn(),
    getActive: vi.fn(),
    plan: vi.fn(),
    findUser: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({
    prisma: { user: { findUnique: m.findUser } },
}));
vi.mock('@/lib/utils/api/api-auth', () => ({
    requireCampaignAccess: m.requireCampaignAccess,
    requireDM: vi.fn(),
}));
vi.mock('@/lib/utils/api/request/rate-limit', () => ({
    checkRateLimit: m.checkRateLimit,
    rateLimitResponse: () => NextResponse.json({}, { status: 429 }),
}));
vi.mock('@/lib/server/call/livekit', () => ({
    isCallConfigured: m.configured,
    createCallToken: m.createToken,
    ensureCallRoom: m.ensureRoom,
}));
vi.mock('@/lib/server/sessions/service', () => ({
    getActiveSession: m.getActive,
}));
vi.mock('@/lib/server/billing/entitlements', async (orig) => ({
    ...(await orig<typeof import('@/lib/server/billing/entitlements')>()),
    getCampaignPlan: m.plan,
}));

import { callTokenHandler } from '../handlers';

import { billingMode } from '@/lib/server/billing/mode';
import { resolveAccess } from '@/lib/utils/billing/plan';

const SECRET = 'top-secret';

const access = (over: Record<string, unknown> = {}) => ({
    userId: 'u1',
    isDM: false,
    campaign: { id: 'c1', kind: 'campaign', demoOwnerId: null },
    ...over,
});

beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('LIVEKIT_URL', 'wss://proj.livekit.cloud');
    vi.stubEnv('LIVEKIT_API_SECRET', SECRET);
    m.requireCampaignAccess.mockResolvedValue(access());
    m.checkRateLimit.mockResolvedValue({ allowed: true });
    m.configured.mockReturnValue(true);
    m.getActive.mockResolvedValue({
        id: 's1',
        name: 'Night',
        startedAt: new Date(),
    });
    m.plan.mockResolvedValue('legend');
    m.findUser.mockResolvedValue({ displayName: 'Ann' });
    m.createToken.mockResolvedValue({
        token: 'jwt',
        url: 'wss://proj.livekit.cloud',
    });
    m.ensureRoom.mockResolvedValue(true);
});

describe('callTokenHandler', () => {
    it('relays the access rejection for a non-member', async () => {
        m.requireCampaignAccess.mockResolvedValue(
            NextResponse.json({ error: API_ERRORS.FORBIDDEN }, { status: 403 })
        );

        expect((await callTokenHandler('c1')).status).toBe(403);
        expect(m.createToken).not.toHaveBeenCalled();
    });

    it('is forbidden in a demo copy', async () => {
        m.requireCampaignAccess.mockResolvedValue(
            access({
                campaign: { id: 'c1', kind: 'campaign', demoOwnerId: 'u9' },
            })
        );

        expect((await callTokenHandler('c1')).status).toBe(403);
        expect(m.createToken).not.toHaveBeenCalled();
    });

    it('answers 429 over the rate limit', async () => {
        m.checkRateLimit.mockResolvedValue({ allowed: false });

        expect((await callTokenHandler('c1')).status).toBe(429);
        expect(m.checkRateLimit.mock.calls[0][0]).toMatchObject({
            scope: 'call-token',
            battleId: 'c1',
            limit: 20,
            windowSeconds: 600,
        });
    });

    it('answers 503 when not configured', async () => {
        m.configured.mockReturnValue(false);

        expect((await callTokenHandler('c1')).status).toBe(503);
    });

    it('answers 503 for a template campaign', async () => {
        m.requireCampaignAccess.mockResolvedValue(
            access({
                campaign: { id: 'c1', kind: 'template', demoOwnerId: null },
            })
        );

        expect((await callTokenHandler('c1')).status).toBe(503);
        expect(m.createToken).not.toHaveBeenCalled();
    });

    it('gives the free plan voice and video when billing is off', async () => {
        vi.stubEnv('BILLING_MODE', 'off');
        m.plan.mockResolvedValue(
            resolveAccess({
                mode: billingMode(),
                isAdmin: false,
                subscriptions: [],
                grant: null,
                now: new Date(),
            })
        );

        const res = await callTokenHandler('c1');

        expect(res.status).toBe(200);
        expect(await res.json()).toMatchObject({ video: true });
        vi.unstubAllEnvs();
    });

    it('creates the room before issuing the token', async () => {
        const res = await callTokenHandler('c1');

        expect(res.status).toBe(200);
        expect(m.ensureRoom).toHaveBeenCalledWith('s1');
        expect(m.ensureRoom.mock.invocationCallOrder[0]).toBeLessThan(
            m.createToken.mock.invocationCallOrder[0]
        );
    });

    it('answers 503 without a token when the room cannot be created', async () => {
        m.ensureRoom.mockResolvedValue(false);

        const res = await callTokenHandler('c1');

        expect(res.status).toBe(503);
        expect(m.createToken).not.toHaveBeenCalled();
    });

    it('does not create a room without an active session', async () => {
        m.getActive.mockResolvedValue(null);
        await callTokenHandler('c1');

        expect(m.ensureRoom).not.toHaveBeenCalled();
    });

    it('answers 409 SESSION_NOT_ACTIVE without an active session', async () => {
        m.getActive.mockResolvedValue(null);

        const res = await callTokenHandler('c1');

        expect(res.status).toBe(409);
        expect((await res.json()).error).toBeTruthy();
        expect(m.createToken).not.toHaveBeenCalled();
    });

    it('answers 403 planFeature callVoice when the plan lacks voice', async () => {
        m.plan.mockResolvedValue({
            plan: 'free',
            source: 'free',
            limits: {},
            features: { callVoice: false, callVideo: false },
            billing: true,
        });

        const res = await callTokenHandler('c1');

        const body = await res.json();

        expect(res.status).toBe(403);
        expect(body.errorKey).toBe('errors.planFeature');
        expect(m.createToken).not.toHaveBeenCalled();
    });

    it('hero has no video, legend does, and the plan is read for the campaign', async () => {
        m.plan.mockResolvedValue('hero');

        const hero = await (await callTokenHandler('c1')).json();

        expect(hero).toMatchObject({
            video: false,
            sessionId: 's1',
            token: 'jwt',
        });
        expect(m.plan).toHaveBeenCalledWith('c1');
        expect(m.createToken.mock.calls[0][0]).toMatchObject({
            sessionId: 's1',
            userId: 'u1',
            name: 'Ann',
            isDM: false,
            video: false,
        });

        m.plan.mockResolvedValue('legend');

        const legend = await (await callTokenHandler('c1')).json();

        expect(legend).toMatchObject({
            video: true,
            url: 'wss://proj.livekit.cloud',
        });
    });

    it('never returns the secret', async () => {
        const text = await (await callTokenHandler('c1')).text();

        expect(text).not.toContain(SECRET);
    });
});
