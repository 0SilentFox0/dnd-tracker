import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { prisma } from '@/lib/db';
import { careerAiPart } from '@/systems/wfrpcareers/server/ai';

vi.mock('@/lib/db', () => ({ prisma: { career: { findMany: vi.fn() } } }));

const findMany = vi.mocked(prisma.career.findMany);

const hero = (careerId?: string, tier = 1) => ({
    characteristics: careerId ? { career: { careerId, tier, ticks: [] } } : {},
});

beforeEach(() => {
    findMany.mockReset();
    findMany.mockResolvedValue([
        {
            id: 'c1',
            name: 'Archivist',
            tiers: [{ name: 'Copyist' }, { name: 'Archivist' }],
        },
    ] as never);
});

describe('careerAiPart', () => {
    it('gives one part per hero, in order', async () => {
        expect(
            await careerAiPart('camp', [hero('c1', 2), hero(), hero('gone')])
        ).toEqual([
            { career: { name: 'Archivist', tier: 2, tierName: 'Archivist' } },
            { career: null },
            { career: null },
        ]);
        expect(findMany).toHaveBeenCalledWith({
            where: { campaignId: 'camp', id: { in: ['c1', 'gone'] } },
            select: { id: true, name: true, tiers: true },
        });
    });

    it('a level the career no longer lists has no name', async () => {
        expect(await careerAiPart('camp', [hero('c1', 4)])).toEqual([
            { career: { name: 'Archivist', tier: 4, tierName: null } },
        ]);
    });

    it('does not ask the database for heroes without a career', async () => {
        await careerAiPart('camp', [hero()]);

        expect(findMany).not.toHaveBeenCalled();
    });
});
