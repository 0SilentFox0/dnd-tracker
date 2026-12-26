import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/utils/api/api-auth', () => ({
    requireCampaignAccess: async () => ({
        userId: 'player',
        isDM: false,
        campaign: { id: 'c1', demoOwnerId: null, members: [] },
    }),
}));
vi.mock('@/lib/server/billing/entitlements', async () =>
    (await import('@/lib/test/mock-entitlements')).entitlementsStub()
);
vi.mock('@/lib/db', () => ({
    prisma: {
        campaign: { findUnique: async () => ({ dmUserId: 'dm' }) },
        aiCredential: { findMany: async () => [{ provider: 'openai' }] },
    },
}));

import { GET } from '../backstory/route';

import type { PlanId } from '@/lib/constants/platform/plans';
import { getCampaignPlan } from '@/lib/server/billing/entitlements';

describe('GET /characters/draft/backstory: the DM has a key', () => {
    beforeEach(() => vi.clearAllMocks());

    it.each<[PlanId, { available: boolean; image: boolean }]>([
        ['free', { available: false, image: false }],
        ['hero', { available: true, image: false }],
        ['legend', { available: true, image: true }],
    ])('%s plan of the DM offers %j', async (plan, expected) => {
        vi.mocked(getCampaignPlan).mockResolvedValue(plan);

        const res = await GET(new Request('http://x'), {
            params: Promise.resolve({ id: 'c1' }),
        });

        expect(await res.json()).toEqual(expected);
        expect(getCampaignPlan).toHaveBeenCalledWith('c1');
    });
});
