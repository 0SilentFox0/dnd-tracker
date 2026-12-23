import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ access: vi.fn(), plan: { value: 'free' } }));

vi.mock('@/lib/utils/api/api-auth', () => ({
    requireCampaignAccess: h.access,
}));
vi.mock('@/lib/server/characters/draft-store', () => ({
    countActiveCharactersOf: vi.fn(async () => 0),
}));
vi.mock('@/lib/server/billing/entitlements', async () => {
    const { entitlementsStub } = await import('@/lib/test/mock-entitlements');

    return {
        ...entitlementsStub(),
        getCampaignPlan: vi.fn(async () => h.plan.value),
    };
});

import { guardDraftAi } from '../draft-ai-guard';

const rules = { system: { key: 'homm' } };

beforeEach(() => {
    h.access.mockResolvedValue({
        userId: 'u1',
        isDM: true,
        campaign: { id: 'c1', demoOwnerId: null, members: [], rules },
    });
});

describe('guardDraftAi plan gate', () => {
    it('requires the DM plan to include the AI assistant', async () => {
        h.plan.value = 'free';

        await expect(guardDraftAi('c1')).rejects.toMatchObject({ status: 403 });

        h.plan.value = 'hero';

        expect(await guardDraftAi('c1')).toEqual({ userId: 'u1', rules });
    });

    it('requires aiImages for avatars', async () => {
        h.plan.value = 'hero';

        await expect(guardDraftAi('c1', 'aiImages')).rejects.toMatchObject({
            status: 403,
        });

        h.plan.value = 'legend';

        expect(await guardDraftAi('c1', 'aiImages')).toEqual({ userId: 'u1', rules });
    });
});
