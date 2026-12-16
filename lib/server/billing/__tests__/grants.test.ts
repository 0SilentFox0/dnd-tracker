import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ upsert: vi.fn(), deleteMany: vi.fn() }));

vi.mock('@/lib/db', () => ({
    prisma: { planGrant: { upsert: m.upsert, deleteMany: m.deleteMany } },
}));

import { revokePlanGrant, setPlanGrant } from '../grants';

describe('plan grants', () => {
    beforeEach(() => vi.clearAllMocks());

    it('upserts one grant per user', async () => {
        const input = { plan: 'legend' as const, expiresAt: null, note: 'friend' };

        await setPlanGrant('u1', 'admin', input);

        expect(m.upsert).toHaveBeenCalledWith({
            where: { userId: 'u1' },
            create: { userId: 'u1', grantedBy: 'admin', ...input },
            update: { grantedBy: 'admin', ...input },
        });
    });

    it('revokes idempotently', async () => {
        await revokePlanGrant('u1');

        expect(m.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1' } });
    });
});
