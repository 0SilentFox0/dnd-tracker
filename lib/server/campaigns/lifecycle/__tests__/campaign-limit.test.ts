import { beforeEach, describe, expect, it, vi } from 'vitest';

const findUnique = vi.fn();

const count = vi.fn();

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({
    prisma: { user: { findUnique }, campaign: { count } },
}));

const { assertCampaignQuotaLocked, assertCanCreateCampaign, canCreateCampaign } =
    await import('../campaign-limit');

describe('campaign limit', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.OPS_ADMIN_EMAILS = 'admin@example.com';
        process.env.BILLING_MODE = 'on';
        findUnique.mockResolvedValue({
            id: 'u',
            email: 'user@example.com',
            subscriptions: [],
        });
    });

    it('allows the first campaign', async () => {
        count.mockResolvedValue(0);

        expect(await canCreateCampaign('u')).toBe(true);
    });

    it('blocks a second campaign', async () => {
        count.mockResolvedValue(1);

        expect(await canCreateCampaign('u')).toBe(false);
        await expect(assertCanCreateCampaign('u')).rejects.toMatchObject({
            status: 403,
        });
    });

    it('raises the limit on a paid plan', async () => {
        findUnique.mockResolvedValue({
            id: 'u',
            email: 'user@example.com',
            subscriptions: [
                {
                    plan: 'hero',
                    status: 'active',
                    currentPeriodEnd: new Date(Date.now() + 86_400_000),
                },
            ],
        });
        count.mockResolvedValue(4);

        expect(await canCreateCampaign('u')).toBe(true);

        count.mockResolvedValue(5);

        await expect(assertCanCreateCampaign('u')).rejects.toMatchObject({
            status: 403,
            params: { limit: 5 },
        });
    });

    it('lets admins create more', async () => {
        findUnique.mockResolvedValue({
            id: 'a',
            email: 'Admin@example.com',
            subscriptions: [],
        });
        count.mockResolvedValue(5);

        expect(await canCreateCampaign('a')).toBe(true);
    });

    describe('billing off', () => {
        beforeEach(() => {
            process.env.BILLING_MODE = 'off';
        });

        it('keeps the pre-billing limit of one with its own error', async () => {
            count.mockResolvedValue(1);

            expect(await canCreateCampaign('u')).toBe(false);
            await expect(assertCanCreateCampaign('u')).rejects.toMatchObject({
                message: 'errors.campaignLimit',
                status: 403,
            });
        });

        it('raises it with an admin grant and keeps the admin bypass', async () => {
            count.mockResolvedValue(3);
            findUnique.mockResolvedValue({
                id: 'u',
                email: 'user@example.com',
                subscriptions: [],
                planGrant: { plan: 'legend', expiresAt: null },
            });

            expect(await canCreateCampaign('u')).toBe(true);

            findUnique.mockResolvedValue({
                id: 'a',
                email: 'admin@example.com',
                subscriptions: [],
            });
            count.mockResolvedValue(50);

            expect(await canCreateCampaign('a')).toBe(true);
        });
    });
});

describe('assertCampaignQuotaLocked', () => {
    const lock = vi.fn();

    const tx = { $executeRaw: lock, campaign: { count } };

    const plan = 'free' as const;

    beforeEach(() => {
        vi.clearAllMocks();
        process.env.BILLING_MODE = 'on';
        findUnique.mockResolvedValue({
            id: 'u',
            email: 'user@example.com',
            subscriptions: [],
        });
    });

    it('takes the per-user advisory lock before counting inside the transaction', async () => {
        count.mockResolvedValue(0);

        await assertCampaignQuotaLocked(tx as never, 'u', plan);

        expect(findUnique).not.toHaveBeenCalled();
        expect(lock).toHaveBeenCalledOnce();
        expect(lock.mock.invocationCallOrder[0]).toBeLessThan(
            count.mock.invocationCallOrder[0]
        );
    });

    it('rejects when the count under the lock is at the limit', async () => {
        count.mockResolvedValue(1);

        await expect(
            assertCampaignQuotaLocked(tx as never, 'u', plan)
        ).rejects.toMatchObject({ status: 403 });
    });
});
