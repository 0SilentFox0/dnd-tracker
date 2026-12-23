import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/server/billing/entitlements', async () =>
    (await import('@/lib/test/mock-entitlements')).entitlementsStub('free')
);

import { assertDeckRoom } from '../deck-room';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { limitsOf } from '@/lib/utils/billing/plan';

const limit = limitsOf('free').decks;

const room = (count: number, max: number | null) =>
    assertDeckRoom(
        {
            slideDeck: {
                aggregate: vi.fn(async () => ({
                    _count: count,
                    _max: { sortOrder: max },
                })),
            },
        } as never,
        'c1'
    );

describe('assertDeckRoom', () => {
    it('gives the place of the next deck', async () => {
        expect(await room(0, null)).toEqual({ sortOrder: 0 });
        expect(await room(limit - 1, 6)).toEqual({ sortOrder: 7 });
    });

    it('throws the plan error at the limit', async () => {
        await expect(room(limit, 0)).rejects.toMatchObject({
            message: API_ERRORS.PLAN_LIMIT,
            status: 403,
        });
    });
});
