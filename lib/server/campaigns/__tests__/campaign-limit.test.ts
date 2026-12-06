import { beforeEach, describe, expect, it, vi } from 'vitest';

const findUnique = vi.fn();

const count = vi.fn();

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({
    prisma: { user: { findUnique }, campaign: { count } },
}));

const { assertCanCreateCampaign, canCreateCampaign } =
    await import('../campaign-limit');

describe('campaign limit', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.OPS_ADMIN_EMAILS = 'admin@example.com';
        findUnique.mockResolvedValue({ id: 'u', email: 'user@example.com' });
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

    it('lets admins create more', async () => {
        findUnique.mockResolvedValue({ id: 'a', email: 'Admin@example.com' });
        count.mockResolvedValue(5);

        expect(await canCreateCampaign('a')).toBe(true);
    });
});
