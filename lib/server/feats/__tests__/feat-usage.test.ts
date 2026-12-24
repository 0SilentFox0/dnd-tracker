import type { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';

const queryRaw = vi.fn();

fakeModule('@/lib/db', () => ({ prisma: { $queryRaw: queryRaw } }));

import { featInUse } from '@/lib/server/feats/feat-usage';

describe('featInUse', () => {
    it('searches the quoted id in feats, raceChoices and classes of the campaign', async () => {
        queryRaw.mockResolvedValueOnce([{ used: true }]);

        expect(await featInUse('c1', 'f1')).toBe(true);

        const [{ sql, values }] = queryRaw.mock.calls[0] as [Prisma.Sql];

        expect(sql).toContain(`"raceChoices"::text LIKE`);
        expect(sql).toContain(`"backgroundChoices"::text LIKE`);
        expect(new Set(values)).toEqual(
            new Set(['c1', 'f1', `%"f1"%`, 'backgrounds'])
        );

        queryRaw.mockResolvedValueOnce([{ used: false }]);

        expect(await featInUse('c1', 'f1')).toBe(false);
    });
});
