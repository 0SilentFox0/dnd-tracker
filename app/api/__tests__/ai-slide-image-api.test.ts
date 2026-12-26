import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as preloadedModule0 from '@/app/api/campaigns/[id]/decks/generate-image/route';
import { loadApiKey } from '@/lib/ai/provider/credentials';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { AI_RATE_LIMITS } from '@/lib/constants/platform/ai';
import * as apiAuth from '@/lib/utils/api/api-auth';

const checkRateLimit = vi.hoisted(() => vi.fn());

vi.mock('@/lib/utils/api/request/rate-limit', async (orig) => ({
    ...(await orig<typeof import('@/lib/utils/api/request/rate-limit')>()),
    checkRateLimit,
}));
vi.mock('@/lib/server/billing/entitlements', async () =>
    (await import('@/lib/test/mock-entitlements')).entitlementsStub()
);
vi.mock('@/lib/utils/api/api-auth', () => ({ requireDM: vi.fn() }));
vi.mock('@/lib/ai/provider/crypto', () => ({ isAiConfigured: () => true }));
vi.mock('@/lib/ai/provider/credentials', () => ({
    loadApiKey: vi.fn(async () => null),
}));
vi.mock('@/lib/ai/provider/settings', () => ({
    getAiSettings: vi.fn(),
    saveAiSettings: vi.fn(),
}));
vi.mock('@/lib/db', () => ({ prisma: {} }));

const body = {
    prompt: 'Таверна',
    provider: 'openai',
    model: 'gpt-image-2',
    aspect: '16:9',
    useCampaignStyle: false,
};

const post = async (b: unknown) => {
    const { POST } = preloadedModule0;

    return POST(
        new Request('http://x', { method: 'POST', body: JSON.stringify(b) }),
        { params: Promise.resolve({ id: 'c1' }) }
    );
};

describe('POST /decks/generate-image', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        checkRateLimit.mockResolvedValue({
            allowed: true,
            count: 1,
            limit: 20,
            retryAfterSeconds: 0,
        });
        vi.mocked(apiAuth.requireDM).mockResolvedValue({
            userId: 'u1',
            isDM: true,
        } as never);
    });

    it('не ДМ — 403', async () => {
        vi.mocked(apiAuth.requireDM).mockResolvedValue(
            NextResponse.json({ error: 'x' }, { status: 403 })
        );

        expect((await post(body)).status).toBe(403);
    });

    it('over the limit: 429 before the DM key is read', async () => {
        checkRateLimit.mockResolvedValue({
            allowed: false,
            count: 21,
            limit: 20,
            retryAfterSeconds: 60,
        });

        const res = await post(body);

        expect(res.status).toBe(429);
        expect(checkRateLimit).toHaveBeenCalledWith(
            expect.objectContaining({
                userId: 'u1',
                scope: 'ai-slide-image',
                battleId: 'c1',
                ...AI_RATE_LIMITS.slideImage,
            })
        );
        expect(loadApiKey).not.toHaveBeenCalled();
    });

    it('невідома модель — 400 AI_MODEL_UNKNOWN', async () => {
        const res = await post({ ...body, model: 'gpt-5.5' });

        expect(res.status).toBe(400);
        expect((await res.json()).error).toBe(API_ERRORS.AI_MODEL_UNKNOWN);
    });

    it('anthropic не має моделей зображень — 400', async () => {
        expect(
            (
                await post({
                    ...body,
                    provider: 'anthropic',
                    model: 'claude-opus-5-5',
                })
            ).status
        ).toBe(400);
    });

    it('немає ключа — 400 AI_KEY_MISSING', async () => {
        const res = await post(body);

        expect(res.status).toBe(400);
        expect((await res.json()).error).toBe(API_ERRORS.AI_KEY_MISSING);
    });
});
