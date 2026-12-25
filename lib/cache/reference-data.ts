import type { Prisma } from '@prisma/client';

import { cacheTags } from '@/lib/cache/tags';
import { type CacheOptions, versionedCache } from '@/lib/cache/versioned';
import { prisma } from '@/lib/db';
import { currentContentWrite } from '@/lib/server/content/write-context';
import { toUnit } from '@/lib/utils/units/to-unit';

// A guarded write must use the transaction snapshot, never a previously cached reference.
export const referenceCache = <T>(
    campaignId: string,
    callback: () => Promise<T>,
    keyParts: string[],
    options: CacheOptions
): (() => Promise<T>) =>
    currentContentWrite()
        ? callback
        : versionedCache(campaignId, callback, keyParts, options);

export const REFERENCE_REVALIDATE_SECONDS = 300;

export async function getCachedSpells(campaignId: string) {
    return referenceCache(
        campaignId,
        async () =>
            prisma.spell.findMany({
                where: { campaignId },
                include: { spellGroup: true },
                orderBy: { level: 'asc' },
            }),
        [cacheTags.spells(campaignId)],
        {
            tags: [cacheTags.spells(campaignId)],
            revalidate: REFERENCE_REVALIDATE_SECONDS,
        }
    )();
}

const UNIT_LIST_ORDER: Prisma.UnitOrderByWithRelationInput[] = [
    { level: 'asc' },
    { name: 'asc' },
];

export async function getCachedUnits(campaignId: string) {
    return referenceCache(
        campaignId,
        async () =>
            prisma.unit
                .findMany({ where: { campaignId }, orderBy: UNIT_LIST_ORDER })
                .then((units) => units.map(toUnit)),
        ['units-v2', cacheTags.units(campaignId)],
        {
            tags: [cacheTags.units(campaignId)],
            revalidate: REFERENCE_REVALIDATE_SECONDS,
        }
    )();
}

export async function getCachedRaces(campaignId: string) {
    return referenceCache(
        campaignId,
        async () => {
            const [races, traits] = await Promise.all([
                prisma.race.findMany({
                    omit: { abilities: true },
                    where: { campaignId },
                    orderBy: { createdAt: 'desc' },
                }),
                prisma.race.findMany({ where: { campaignId }, select: { id: true, abilities: true } }),
            ]);

            const counts = new Map(
                traits.map(({ id, abilities }) => [id, Array.isArray(abilities) ? abilities.length : 0])
            );

            return races.map((race) => ({ ...race, abilityCount: counts.get(race.id) ?? 0 }));
        },
        ['races-v2', cacheTags.races(campaignId)],
        {
            tags: [cacheTags.races(campaignId)],
            revalidate: REFERENCE_REVALIDATE_SECONDS,
        }
    )();
}

/** `ids`: the classes the caller looks up. A class is some 30 KB, so a guarded write reads only these; the cached library comes whole. */
export async function getCachedClasses(campaignId: string, ids?: string[]) {
    const id = currentContentWrite() && ids ? { in: ids } : undefined;

    return referenceCache(
        campaignId,
        async () =>
            prisma.gameClass.findMany({
                where: { campaignId, id },
                orderBy: { createdAt: 'asc' },
            }),
        [cacheTags.classes(campaignId)],
        {
            tags: [cacheTags.classes(campaignId)],
            revalidate: REFERENCE_REVALIDATE_SECONDS,
        }
    )();
}

export async function getCachedFeats(campaignId: string) {
    return referenceCache(
        campaignId,
        async () =>
            prisma.feat.findMany({
                where: { campaignId },
                orderBy: [{ type: 'asc' }, { name: 'asc' }],
            }),
        [cacheTags.feats(campaignId)],
        {
            tags: [cacheTags.feats(campaignId)],
            revalidate: REFERENCE_REVALIDATE_SECONDS,
        }
    )();
}

export async function getCachedBackgrounds(campaignId: string) {
    return referenceCache(
        campaignId,
        async () =>
            prisma.background.findMany({
                where: { campaignId },
                orderBy: { name: 'asc' },
            }),
        [cacheTags.backgrounds(campaignId)],
        {
            tags: [cacheTags.backgrounds(campaignId)],
            revalidate: REFERENCE_REVALIDATE_SECONDS,
        }
    )();
}

export async function getCachedCareers(campaignId: string) {
    return referenceCache(
        campaignId,
        async () =>
            prisma.career.findMany({
                where: { campaignId },
                orderBy: { name: 'asc' },
            }),
        [cacheTags.careers(campaignId)],
        {
            tags: [cacheTags.careers(campaignId)],
            revalidate: REFERENCE_REVALIDATE_SECONDS,
        }
    )();
}
