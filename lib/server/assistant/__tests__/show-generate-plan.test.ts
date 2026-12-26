import { describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    generate: vi.fn(),
    prepare: vi.fn(),
    plan: { value: 'hero' as string },
}));

vi.mock('@/lib/ai/images/images', () => ({ generateSlideImage: h.generate }));
vi.mock('@/lib/server/show/action-service', () => ({
    prepareShowAction: h.prepare,
    runShowOperation: vi.fn(),
}));
vi.mock('@/lib/server/show/deck-store', () => ({ persistSlideImages: vi.fn() }));
vi.mock('@/lib/server/billing/entitlements', async () => {
    const { entitlementsStub } = await import('@/lib/test/mock-entitlements');

    return {
        ...entitlementsStub(),
        getCampaignPlan: vi.fn(async () => h.plan.value),
    };
});

import { SHOW_ACTIONS } from '../actions/show';
import type { AssistantCaller, AssistantWriteAction } from '../types';

const caller = {
    actor: {
        campaignId: 'camp',
        userId: 'dm',
        isDM: true,
        via: 'session',
        scopes: null,
    },
    locale: 'en',
} as unknown as AssistantCaller;

const action = SHOW_ACTIONS.find(
    (a) => a.id === 'show.generate'
) as AssistantWriteAction;

const raw = {
    explicitRequest: true,
    body: {
        prompt: 'A dragon',
        provider: 'google',
        model: 'm',
        aspect: '16:9',
        useCampaignStyle: false,
    },
};

describe('show.generate plan gate', () => {
    it('refuses prepare and external on a plan without aiImages', async () => {
        h.plan.value = 'hero';

        await expect(action.prepare(caller, raw)).rejects.toMatchObject({
            status: 403,
        });
        await expect(
            action.external?.(caller, raw, undefined)
        ).rejects.toMatchObject({ status: 403 });
        expect(h.prepare).not.toHaveBeenCalled();
        expect(h.generate).not.toHaveBeenCalled();
    });

    it('proceeds on Legend', async () => {
        h.plan.value = 'legend';
        h.prepare.mockResolvedValue({});
        h.generate.mockResolvedValue({ url: 'u' });

        await action.prepare(caller, raw);

        expect(h.prepare).toHaveBeenCalled();
    });
});
