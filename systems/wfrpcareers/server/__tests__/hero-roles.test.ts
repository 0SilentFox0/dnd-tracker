import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

const findMany = vi.hoisted(() => vi.fn());

vi.mock('@/lib/db', () => ({ prisma: { career: { findMany } } }));

import { wfrpHeroRoles } from '@/systems/wfrpcareers/server/hero-roles';

const hero = (id: string, careerId?: string, tier = 1) => ({
    id,
    characteristics: careerId ? { career: { careerId, tier, ticks: [] } } : {},
});

const read = async (heroes: ReturnType<typeof hero>[]) =>
    Object.fromEntries(await wfrpHeroRoles({ campaignId: 'c', heroes }));

describe('wfrpHeroRoles', () => {
    beforeEach(() => {
        findMany.mockReset();
        findMany.mockResolvedValue([
            { id: 'k1', name: 'Wizard' },
            { id: 'k2', name: 'Soldier' },
        ]);
    });

    it('names the career and its level of every hero in one read without the tiers', async () => {
        expect(
            await read([hero('a', 'k1', 2), hero('b', 'k2'), hero('d', 'k1')])
        ).toEqual({
            a: { name: 'Wizard', level: 2 },
            b: { name: 'Soldier', level: 1 },
            d: { name: 'Wizard', level: 1 },
        });
        expect(findMany).toHaveBeenCalledTimes(1);
        expect(findMany).toHaveBeenCalledWith({
            where: { campaignId: 'c', id: { in: ['k1', 'k2'] } },
            select: { id: true, name: true },
        });
    });

    it('leaves out a hero without a career and one whose career is deleted', async () => {
        expect(
            await read([hero('a', 'k1'), hero('b'), hero('d', 'gone')])
        ).toEqual({ a: { name: 'Wizard', level: 1 } });
    });

    it('reads nothing when no hero has a career', async () => {
        expect(await read([hero('a'), hero('b')])).toEqual({});
        expect(findMany).not.toHaveBeenCalled();
    });
});
