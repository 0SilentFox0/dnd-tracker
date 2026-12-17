import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    lock: vi.fn(),
    count: vi.fn(),
    create: vi.fn(),
    assertLimit: vi.fn(),
}));

const tx = vi.hoisted(() => ({}) as Record<string, unknown>);

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => {
    const client = {
        worldMap: {
            count: h.count,
            create: h.create,
            findFirst: vi.fn().mockResolvedValue(null),
        },
        $executeRaw: h.lock,
    };

    Object.assign(tx, client);

    return {
        prisma: {
            ...client,
            $transaction: (fn: (t: unknown) => unknown) => fn(tx),
        },
    };
});
vi.mock('@/lib/server/billing/entitlements', () => ({
    getCampaignPlan: vi.fn().mockResolvedValue('free'),
    assertLimit: h.assertLimit,
}));
vi.mock('@/lib/server/world/map-store', () => ({
    toWorldMap: (v: unknown) => v,
}));
vi.mock('@/lib/supabase/world-map-storage', () => ({
    ownedWorldMapPath: () => true,
}));

import { writeMapsCreate } from '../writers-maps';

const args = () =>
    ({
        campaignId: 'c1',
        input: { name: 'M', imageUrl: 'https://x.test/m.png', width: 10, height: 10 },
        emitWorldChanged: vi.fn(),
    }) as never;

beforeEach(() => {
    vi.clearAllMocks();
    h.count.mockResolvedValue(0);
    h.create.mockResolvedValue({ id: 'm1', name: 'M' });
});

describe('writeMapsCreate limit', () => {
    it('re-checks the limit under the campaign lock right before creating', async () => {
        await writeMapsCreate(args());

        expect(h.lock).toHaveBeenCalledOnce();
        expect(h.assertLimit).toHaveBeenCalledTimes(2);
        expect(h.lock.mock.invocationCallOrder[0]).toBeLessThan(
            h.create.mock.invocationCallOrder[0]
        );
    });

    it('does not create when the limit check under the lock throws', async () => {
        h.assertLimit
            .mockImplementationOnce(() => undefined)
            .mockImplementationOnce(() => {
                throw new Error('limit');
            });

        await expect(writeMapsCreate(args())).rejects.toThrow('limit');
        expect(h.create).not.toHaveBeenCalled();
    });
});
