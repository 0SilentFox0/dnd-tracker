import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    info: vi.fn(),
    subs: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({
    prisma: {
        subscription: { findMany: h.subs },
        billingCustomer: { findUnique: vi.fn().mockResolvedValue(null) },
    },
}));
vi.mock('@/lib/server/billing/entitlements', () => ({
    getUserPlanInfo: h.info,
}));
vi.mock('@/lib/server/campaigns/lifecycle/campaign-limit', () => ({
    countOwnedCampaigns: vi.fn().mockResolvedValue(1),
}));

import { getBillingState } from '../state';

const sub = (status: string, end: Date) => ({
    id: 'sub_1',
    userId: 'u1',
    plan: 'hero',
    interval: 'month',
    status,
    currentPeriodEnd: end,
    cancelAtPeriodEnd: false,
});

beforeEach(() => {
    h.info.mockResolvedValue({
        plan: 'free',
        source: 'free',
        isAdmin: false,
        grant: null,
        access: { billing: true, limits: {}, features: {} },
    });
});

describe('getBillingState', () => {
    it('ignores an ended subscription so a free user is offered checkout again', async () => {
        h.subs.mockResolvedValue([sub('canceled', new Date('2020-01-01'))]);

        const state = await getBillingState('u1');

        expect(state.status).toBeNull();
        expect(state.currentPeriodEnd).toBeNull();
    });

    it('reports the live subscription of a paying user', async () => {
        h.info.mockResolvedValue({
            plan: 'hero',
            source: 'subscription',
            isAdmin: false,
            grant: null,
            access: { billing: true, limits: {}, features: {} },
        });
        h.subs.mockResolvedValue([sub('active', new Date('2999-01-01'))]);

        const state = await getBillingState('u1');

        expect(state.status).toBe('active');
    });
});
