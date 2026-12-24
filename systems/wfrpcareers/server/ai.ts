import { prisma } from '@/lib/server/systems/kit';
import { readCharacteristics } from '@/systems/wfrp/rules/public';
import type { AiHeroPart } from '@/systems/wfrp/server/public';

function tierName(tiers: unknown, tier: number): string | null {
    const entry = Array.isArray(tiers)
        ? (tiers[tier - 1] as { name?: unknown } | undefined)
        : undefined;

    return typeof entry?.name === 'string' ? entry.name : null;
}

export const careerAiPart: AiHeroPart = async (campaignId, heroes) => {
    const held = heroes.map((hero) => readCharacteristics(hero).career);

    const ids = [...new Set(held.flatMap((c) => (c ? [c.careerId] : [])))];

    const rows = ids.length
        ? await prisma.career.findMany({
              where: { campaignId, id: { in: ids } },
              select: { id: true, name: true, tiers: true },
          })
        : [];

    const byId = new Map(rows.map((r) => [r.id, r]));

    return held.map((career) => {
        const row = career && byId.get(career.careerId);

        return {
            career: row
                ? {
                      name: row.name,
                      tier: career.tier,
                      tierName: tierName(row.tiers, career.tier),
                  }
                : null,
        };
    });
};
