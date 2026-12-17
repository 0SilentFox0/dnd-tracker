import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ findFirst: vi.fn(), warn: vi.fn() }));

vi.mock('@/lib/db', () => ({ prisma: { accountDeletion: { findFirst: h.findFirst } } }));
vi.mock('@/lib/utils/common/logger', () => ({
    logger: { warn: h.warn, error: vi.fn(), info: vi.fn() },
}));

import { trialUsedByDeletedAccount } from '../trial-guard';

beforeEach(() => {
    h.findFirst.mockReset();
    delete process.env.ADMIN_HASH_SECRET;
});

describe('trialUsedByDeletedAccount', () => {
    it('warns once when ADMIN_HASH_SECRET is missing and allows the trial', async () => {
        expect(await trialUsedByDeletedAccount('a@b.c')).toBe(false);
        expect(await trialUsedByDeletedAccount('a@b.c')).toBe(false);

        expect(h.warn).toHaveBeenCalledTimes(1);
        expect(h.findFirst).not.toHaveBeenCalled();
    });

    it('finds the tombstone by email hash', async () => {
        process.env.ADMIN_HASH_SECRET = 'secret';
        h.findFirst.mockResolvedValue({ id: 'd1' });

        expect(await trialUsedByDeletedAccount('a@b.c')).toBe(true);
    });
});
