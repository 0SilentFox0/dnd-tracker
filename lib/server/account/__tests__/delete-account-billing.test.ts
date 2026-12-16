import { describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ transaction: vi.fn() }));

vi.mock('@/lib/db', () => ({ prisma: { $transaction: h.transaction } }));

import { deleteAccount } from '../delete-account';

describe('deleteAccount billing', () => {
    it('aborts before touching the database when subscriptions cannot be cancelled', async () => {
        const removeAuthUser = vi.fn();

        await expect(
            deleteAccount('u1', {
                cancelSubscriptions: vi.fn().mockRejectedValue(new Error('boom')),
                removeAuthUser,
            })
        ).rejects.toThrow('boom');

        expect(h.transaction).not.toHaveBeenCalled();
        expect(removeAuthUser).not.toHaveBeenCalled();
    });
});
