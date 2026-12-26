import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { retellHandler } from '../retell-handler';

import { RETELL_MAX_CHARS } from '@/lib/ai/prompts/session-retell';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import * as apiAuth from '@/lib/utils/api/access/require-non-demo-dm';

const h = vi.hoisted(() => ({
    generate: vi.fn(),
    configured: vi.fn(),
    pick: vi.fn(),
    limit: vi.fn(),
    plan: { value: 'legend' as string },
}));

const KEY = 'sk-secret-key-123';

vi.mock('@/lib/server/billing/entitlements', async () => {
    const stub = (await import('@/lib/test/mock-entitlements')).entitlementsStub();

    return {
        ...stub,
        getCampaignPlan: vi.fn(async () => h.plan.value),
    };
});
vi.mock('ai', async (orig) => ({
    ...(await orig<object>()),
    generateText: h.generate,
}));
vi.mock('@/lib/ai/provider/crypto', () => ({ isAiConfigured: h.configured }));
vi.mock('@/lib/ai/provider/dm-model', () => ({ pickDmSmartTextModel: h.pick }));
vi.mock('@/lib/ai/provider/settings', () => ({
    getAiSettings: async () => ({ instructions: 'Epic tone' }),
}));
vi.mock('@/lib/db', () => ({
    prisma: { worldSession: { findFirst: vi.fn(), updateMany: vi.fn() } },
}));
vi.mock('@/lib/utils/api/access/require-non-demo-dm', () => ({
    requireNonDemoDM: vi.fn(),
}));
vi.mock('@/lib/utils/api/request/rate-limit', () => ({
    checkRateLimit: h.limit,
    rateLimitResponse: () => NextResponse.json({ error: 'rl' }, { status: 429 }),
}));
vi.mock('@/lib/i18n/locale/request-locale', () => ({
    getRequestLocale: async () => 'en',
}));
vi.mock('@/lib/i18n/translate/translator', () => ({
    getTranslator: async () => (key: string) => key,
}));
vi.mock('@/lib/server/sessions/service', () => ({
    getSessionDetail: vi.fn(async () => ({ id: 's1', summary: { ai: 'ok' } })),
}));

const summary = {
    v: 1,
    durationMin: 5,
    headline: {},
    battles: { items: [], more: 0 },
    heroes: { items: [], more: 0 },
    travel: { legs: 0, rests: 0, places: [] },
    quests: { items: [], more: 0 },
    scenes: { items: [], more: 0 },
    ai: { text: 'OLD', model: 'm0', at: 'x' },
};

const post = () =>
    retellHandler(new Request('http://x', { method: 'POST' }), 'c1', 's1');

describe('retellHandler', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        h.plan.value = 'legend';
        h.configured.mockReturnValue(true);
        h.pick.mockResolvedValue({ model: {}, provider: 'anthropic', modelId: 'm1' });
        h.limit.mockResolvedValue({ allowed: true });
        h.generate.mockResolvedValue({ text: '  A tale.  ' });
        vi.mocked(apiAuth.requireNonDemoDM).mockResolvedValue({
            userId: 'u1',
            isDM: true,
        } as never);
        vi.mocked(prisma.worldSession.findFirst).mockResolvedValue({
            summary,
        } as never);
        vi.mocked(prisma.worldSession.updateMany).mockResolvedValue({
            count: 1,
        } as never);
    });

    it('503 when AI is not configured', async () => {
        h.configured.mockReturnValue(false);

        expect((await post()).status).toBe(503);
        expect(h.generate).not.toHaveBeenCalled();
    });

    it('403 planFeature on the free plan', async () => {
        h.plan.value = 'free';

        const res = await post();

        expect(res.status).toBe(403);
        expect((await res.json()).error).toBe(API_ERRORS.PLAN_FEATURE);
    });

    it('400 AI_KEY_MISSING without a key', async () => {
        h.pick.mockResolvedValue(null);

        const res = await post();

        expect(res.status).toBe(400);
        expect((await res.json()).error).toBe(API_ERRORS.AI_KEY_MISSING);
    });

    it('409 when the session has no summary', async () => {
        vi.mocked(prisma.worldSession.findFirst).mockResolvedValue({
            summary: null,
        } as never);

        const res = await post();

        expect(res.status).toBe(409);
        expect((await res.json()).error).toBe(API_ERRORS.SESSION_SUMMARY_MISSING);
    });

    it('stores the retelling in summary.ai, replacing the old one', async () => {
        const res = await post();

        expect(res.status).toBe(200);

        const prompt = h.generate.mock.calls[0][0].prompt as string;

        expect(prompt).toContain('Epic tone');
        expect(prompt).not.toContain('OLD');

        const data = vi.mocked(prisma.worldSession.updateMany).mock.calls[0][0]
            .data as { summary: { ai: { text: string; model: string } } };

        expect(data.summary.ai).toMatchObject({ text: 'A tale.', model: 'm1' });
    });

    it('writes back the whole recap of this session with a capped text', async () => {
        h.generate.mockResolvedValue({ text: 'a'.repeat(5000) });

        await post();

        const { ai: _old, ...recap } = summary;

        expect(prisma.worldSession.updateMany).toHaveBeenCalledExactlyOnceWith({
            where: { id: 's1', campaignId: 'c1' },
            data: {
                summary: {
                    ...recap,
                    ai: {
                        text: 'a'.repeat(RETELL_MAX_CHARS),
                        model: 'm1',
                        at: expect.any(String),
                    },
                },
            },
        });
    });

    it('404 when the session was deleted while the model was writing', async () => {
        vi.mocked(prisma.worldSession.updateMany).mockResolvedValue({
            count: 0,
        } as never);

        const res = await post();

        expect(res.status).toBe(404);
        expect((await res.json()).error).toBe(
            API_ERRORS.WORLD_SESSION_NOT_FOUND
        );
    });

    it('provider failure never leaks the key', async () => {
        h.generate.mockRejectedValue(new Error(`bad ${KEY}`));

        const res = await post();

        expect(res.status).toBe(502);
        expect(await res.text()).not.toContain(KEY);
        expect(prisma.worldSession.updateMany).not.toHaveBeenCalled();
    });
});
