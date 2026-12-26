import { beforeEach, describe, expect, it, vi } from 'vitest';

const queryRaw = vi.hoisted(() => vi.fn());

vi.mock('@/lib/db', () => ({ prisma: { $queryRaw: queryRaw } }));

import { isUserBanned } from '../banned';

describe('isUserBanned', () => {
    beforeEach(() => queryRaw.mockReset());

    it('reads the ban of the auth user', async () => {
        queryRaw
            .mockResolvedValueOnce([{ ok: true }])
            .mockResolvedValueOnce([{ banned: true }]);

        expect(await isUserBanned('u1')).toBe(true);
    });

    it.each([[[{ banned: false }]], [[{ banned: null }]], [[]]])(
        'is false for %j',
        async (rows) => {
            queryRaw
                .mockResolvedValueOnce([{ ok: true }])
                .mockResolvedValueOnce(rows);

            expect(await isUserBanned('u1')).toBe(false);
        }
    );

    it('is false in a database without the auth schema', async () => {
        queryRaw.mockResolvedValueOnce([{ ok: false }]);

        expect(await isUserBanned('u1')).toBe(false);
        expect(queryRaw).toHaveBeenCalledTimes(1);
    });
});
