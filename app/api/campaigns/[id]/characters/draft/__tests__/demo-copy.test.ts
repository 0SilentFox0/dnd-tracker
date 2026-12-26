import { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';

const hoisted = vi.hoisted(() => ({ access: vi.fn(), availability: vi.fn() }));

vi.mock('@/lib/utils/api/api-auth', () => ({
    requireCampaignAccess: hoisted.access,
}));
vi.mock('@/lib/ai/provider/dm-model', () => ({
    readDmAiAvailability: hoisted.availability,
    pickDmTextModel: vi.fn(),
}));
vi.mock('@/lib/server/billing/entitlements', async () => {
    const { entitlementsStub } = await import('@/lib/test/mock-entitlements');

    return entitlementsStub();
});
vi.mock('@/lib/server/characters/draft-store', () => ({
    countActiveCharactersOf: vi.fn(async () => 0),
}));

import { readBackstoryAvailability } from '../backstory/generate-backstory';
import { guardDraftAi } from '../draft-ai-guard';

const access = (demoOwnerId: string | null) =>
    hoisted.access.mockResolvedValue({
        userId: 'u1',
        isDM: true,
        campaign: { id: 'c1', demoOwnerId, members: [] },
    });

beforeEach(() => vi.clearAllMocks());

describe('draft AI on a demo copy', () => {
    it('guardDraftAi refuses with 403 DEMO_FEATURE_DISABLED', async () => {
        access('u1');

        const res = await guardDraftAi('c1');

        expect(res).toBeInstanceOf(NextResponse);
        expect((res as NextResponse).status).toBe(403);
        expect(await (res as NextResponse).json()).toMatchObject({
            error: API_ERRORS.DEMO_FEATURE_DISABLED,
        });
    });

    it('guardDraftAi passes an ordinary campaign', async () => {
        access(null);

        expect(await guardDraftAi('c1')).toEqual({ userId: 'u1' });
    });

    it('backstory availability reports unavailable without asking the provider', async () => {
        access('u1');

        const res = await readBackstoryAvailability('c1');

        expect(await res.json()).toEqual({ available: false, image: false });
        expect(hoisted.availability).not.toHaveBeenCalled();
    });
});
