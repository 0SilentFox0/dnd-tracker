import { prisma } from '@/lib/server/systems/kit';
import type { HeroRoleReader } from '@/lib/server/systems/types';
import { readCharacteristics } from '@/systems/wfrp/rules/characteristics/keys';

export const wfrpHeroRoles: HeroRoleReader = async ({ campaignId, heroes }) => {
    const held = heroes.flatMap((hero) => {
        const { career } = readCharacteristics(hero);

        return career ? [{ heroId: hero.id, ...career }] : [];
    });

    if (held.length === 0) return new Map();

    // only the names: `tiers` is a heavy JSON column
    const careers = await prisma.career.findMany({
        where: {
            campaignId,
            id: { in: [...new Set(held.map((h) => h.careerId))] },
        },
        select: { id: true, name: true },
    });

    const names = new Map(careers.map((c) => [c.id, c.name]));

    return new Map(
        held.flatMap(({ heroId, careerId, tier }) => {
            const name = names.get(careerId);

            return name ? [[heroId, { name, level: tier }]] : [];
        })
    );
};
