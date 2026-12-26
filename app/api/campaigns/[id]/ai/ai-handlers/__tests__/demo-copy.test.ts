import { beforeEach, describe, expect, it, vi } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { getCampaignPlan } from '@/lib/server/billing/entitlements';

const hoisted = vi.hoisted(() => ({
    session: vi.fn(),
    findCampaign: vi.fn(),
}));

vi.mock('@/lib/server/billing/entitlements', async () =>
    (await import('@/lib/test/mock-entitlements')).entitlementsStub()
);
vi.mock('@/lib/auth', () => ({ getSessionUserId: hoisted.session }));
vi.mock('@/lib/db', () => ({
    prisma: { campaign: { findUnique: hoisted.findCampaign } },
}));
vi.mock('@/lib/ai/provider/crypto', () => ({ isAiConfigured: () => true }));

import { aiGuard } from '../guard';
import { generateSlideImageHandler } from '../images';
import { listThreadsHandler } from '../threads';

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

beforeEach(() => {
    vi.clearAllMocks();
    hoisted.session.mockResolvedValue('u1');
});

describe('AI entry points on a demo copy', () => {
    it('aiGuard refuses with 403 DEMO_FEATURE_DISABLED', async () => {
        found('u1');

        const res = await aiGuard('c1');

        expect(res).toBeInstanceOf(Response);
        expect((res as Response).status).toBe(403);
        expect(await (res as Response).json()).toMatchObject({
            error: API_ERRORS.DEMO_FEATURE_DISABLED,
        });
    });

    it('aiGuard passes an ordinary campaign', async () => {
        found(null);

        expect(await aiGuard('c1')).toMatchObject({ userId: 'u1' });
    });

    it('aiGuard needs aiAssistant of the DM plan', async () => {
        found(null);
        vi.mocked(getCampaignPlan).mockResolvedValueOnce('free');

        await expect(aiGuard('c1')).rejects.toMatchObject({
            status: 403,
            message: API_ERRORS.PLAN_FEATURE,
        });
    });

    it('slide images need aiImages on top of aiAssistant', async () => {
        found(null);
        vi.mocked(getCampaignPlan).mockResolvedValue('hero');

        const res = await generateSlideImageHandler(
            new Request('http://x', { method: 'POST', body: '{}' }),
            'c1'
        );

        expect(res.status).toBe(403);
        expect(await res.json()).toMatchObject({
            errorKey: API_ERRORS.PLAN_FEATURE,
        });
    });

    it('the thread list handler is refused', async () => {
        found('u1');

        const res = await listThreadsHandler(new Request('http://x'), 'c1');

        expect(res.status).toBe(403);
    });

    it('the slide image handler is refused', async () => {
        found('u1');

        const res = await generateSlideImageHandler(
            new Request('http://x', { method: 'POST', body: '{}' }),
            'c1'
        );

        expect(res.status).toBe(403);
    });
});
