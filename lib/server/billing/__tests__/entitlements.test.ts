import { describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ findMany: vi.fn(), findUnique: vi.fn() }));

vi.mock('@/lib/db', () => ({
    prisma: { user: { findMany: h.findMany, findUnique: h.findUnique } },
}));

import {
    assertFeature,
    assertLimit,
    getUserPlanInfo,
    getUserPlans,
} from '../entitlements';

describe('assertLimit', () => {
    it('allows below the limit and throws at it with the limit param', () => {
        expect(() => assertLimit('free', 'campaigns', 0)).not.toThrow();
        expect(() => assertLimit('free', 'campaigns', 1)).toThrow(
            expect.objectContaining({
                message: 'errors.planLimit',
                status: 403,
                params: { limit: 1 },
            })
        );
    });
});

describe('assertFeature', () => {
    it('throws for a missing feature with the feature param', () => {
        expect(() => assertFeature('hero', 'customDice')).not.toThrow();
        expect(() => assertFeature('free', 'customDice')).toThrow(
            expect.objectContaining({
                message: 'errors.planFeature',
                status: 403,
                params: { feature: 'customDice' },
            })
        );
    });
});

describe('plans with grants', () => {
    const user = (id: string, over: Record<string, unknown> = {}) => ({
        id,
        email: `${id}@example.test`,
        subscriptions: [],
        planGrant: null,
        ...over,
    });

    it('resolves all users from one query', async () => {
        h.findMany.mockResolvedValue([
            user('a', { planGrant: { plan: 'legend', expiresAt: null } }),
            user('b', {
                planGrant: { plan: 'legend', expiresAt: new Date(0) },
            }),
            user('c', {
                subscriptions: [
                    {
                        plan: 'hero',
                        status: 'active',
                        currentPeriodEnd: new Date(Date.now() + 1e9),
                    },
                ],
                planGrant: { plan: 'hero', expiresAt: null },
            }),
        ]);

        const plans = await getUserPlans(['a', 'b', 'c']);

        expect(Object.fromEntries(plans)).toEqual({
            a: 'legend',
            b: 'free',
            c: 'hero',
        });
        expect(h.findMany).toHaveBeenCalledTimes(1);
    });

    it('reports source and grant for one user', async () => {
        h.findUnique.mockResolvedValue(
            user('a', { planGrant: { plan: 'hero', expiresAt: null } })
        );

        expect(await getUserPlanInfo('a')).toEqual({
            plan: 'hero',
            source: 'grant',
            isAdmin: false,
            grant: { plan: 'hero', expiresAt: null },
        });
    });
});
