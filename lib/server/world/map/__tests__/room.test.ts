import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/server/billing/entitlements', async () =>
    (await import('@/lib/test/mock-entitlements')).entitlementsStub('free')
);

import { API_ERRORS } from '@/lib/constants/api-errors';
import { getCampaignPlan } from '@/lib/server/billing/entitlements';
import { assertWorldMapRoom } from '@/lib/server/world/map/room';
import { limitsOf } from '@/lib/utils/billing/plan';

const limit = limitsOf('free').worldMaps;

const tx = {
    $queryRaw: vi.fn(),
    $executeRaw: vi.fn(),
    worldMap: { count: vi.fn() },
};

const run = () => assertWorldMapRoom(tx as never, 'c1');

describe('assertWorldMapRoom', () => {
    beforeEach(() => vi.clearAllMocks());

    it('passes below the limit and counts only after taking the lock', async () => {
        tx.worldMap.count.mockResolvedValue(limit - 1);

        await expect(run()).resolves.toBeUndefined();
        expect(tx.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
            tx.worldMap.count.mock.invocationCallOrder[0]
        );
        expect(tx.worldMap.count).toHaveBeenCalledWith({
            where: { campaignId: 'c1' },
        });
    });

    it('reads the plan on the same connection', async () => {
        tx.worldMap.count.mockResolvedValue(0);
        await run();

        expect(getCampaignPlan).toHaveBeenCalledWith('c1', tx);
    });

    it('throws the plan error at the limit', async () => {
        tx.worldMap.count.mockResolvedValue(limit);

        await expect(run()).rejects.toMatchObject({
            message: API_ERRORS.PLAN_LIMIT,
            status: 403,
        });
    });
});
