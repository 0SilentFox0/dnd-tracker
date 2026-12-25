import { describe, expect, it, vi } from 'vitest';

import { fakeModule } from '@/lib/test/fake-modules';

fakeModule('@/lib/db', () => ({
    prisma: { race: { findMany: vi.fn() } },
}));
fakeModule('@/lib/cache/versioned', () => ({
    versionedCache: (_campaignId: string, read: () => unknown) => read,
}));

import { getCachedRaces } from '@/lib/cache/reference-data';
import { prisma } from '@/lib/db';

describe('the race list reference', () => {
    it('counts the traits of a row it sends without them, and keeps the ones it has', async () => {
        vi.mocked(prisma.race.findMany).mockImplementation(((args: { select?: unknown }) =>
            Promise.resolve(
                args.select
                    ? [
                          { id: 'own', abilities: [{}, {}, {}] },
                          { id: 'base', abilities: [{}] },
                      ]
                    : [{ id: 'own' }, { id: 'base', abilities: [{}] }]
            )) as never);

        expect(await getCachedRaces('c1')).toEqual([
            { id: 'own', abilityCount: 3 },
            { id: 'base', abilities: [{}], abilityCount: 1 },
        ]);
    });
});
