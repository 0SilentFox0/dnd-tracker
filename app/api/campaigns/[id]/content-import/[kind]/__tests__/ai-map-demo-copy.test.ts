import { beforeEach, describe, expect, it, vi } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';

const hoisted = vi.hoisted(() => ({
    findCampaign: vi.fn(),
    aiMapResponse: vi.fn(),
    aiMapAvailable: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
    prisma: { campaign: { findUnique: hoisted.findCampaign } },
}));
vi.mock('@/lib/server/content/content-routes', async () => {
    const { handleApiError } = await import(
        '@/lib/utils/api/response/error-handler'
    );

    return {
        runContent: async (
            { action }: { action: string },
            fn: (actor: unknown, params: unknown) => Promise<Response>
        ) => {
            try {
                return await fn({ campaignId: 'c1' }, { kind: 'feats' });
            } catch (error) {
                return handleApiError(error, { action });
            }
        },
    };
});
vi.mock('@/lib/server/content/import/ai-map', () => ({
    aiMapResponse: hoisted.aiMapResponse,
    aiMapAvailable: hoisted.aiMapAvailable,
}));
vi.mock('@/lib/server/content/import/kind', () => ({
    importKindOf: (k: string) => k,
}));

import { GET, POST } from '../ai-map/route';

const ctx = { params: Promise.resolve({ id: 'c1', kind: 'feats' }) };

const post = () =>
    POST(
        new Request('http://x', {
            method: 'POST',
            body: JSON.stringify({ headers: [], sample: [] }),
        }),
        ctx
    );

beforeEach(() => vi.clearAllMocks());

describe('import AI mapping on a demo copy', () => {
    it('POST is refused with 403 DEMO_FEATURE_DISABLED', async () => {
        hoisted.findCampaign.mockResolvedValue({ demoOwnerId: 'u1' });

        const res = await post();

        expect(res.status).toBe(403);
        expect(await res.json()).toMatchObject({
            error: API_ERRORS.DEMO_FEATURE_DISABLED,
        });
        expect(hoisted.aiMapResponse).not.toHaveBeenCalled();
    });

    it('GET reports AI as unavailable instead of failing', async () => {
        hoisted.findCampaign.mockResolvedValue({ demoOwnerId: 'u1' });

        const res = await GET(new Request('http://x'), ctx);

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ available: false });
        expect(hoisted.aiMapAvailable).not.toHaveBeenCalled();
    });

    it('an ordinary campaign reaches the handler', async () => {
        hoisted.findCampaign.mockResolvedValue({ demoOwnerId: null });
        hoisted.aiMapAvailable.mockResolvedValue(true);

        const res = await GET(new Request('http://x'), ctx);

        expect(await res.json()).toEqual({ available: true });
    });
});
