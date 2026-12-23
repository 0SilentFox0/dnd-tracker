import { LOCATION_ORPHAN_MIN_AGE_MS } from '@/lib/constants/world';
import { prisma } from '@/lib/db';
import { sweepEach } from '@/lib/server/cron/sweep-each';
import { pickOrphanLocationFiles } from '@/lib/server/world/location-file-sweep';
import {
    listUnitProfileFiles,
    removeUnitProfileObjects,
} from '@/lib/supabase/world-map-storage';

/** Removes unit profile uploads that no profile references; copies and published templates point at the source campaign's storage, so references are searched across all campaigns. */
export async function sweepOrphanUnitProfileFiles(
    campaignId: string,
    {
        olderThanMs = LOCATION_ORPHAN_MIN_AGE_MS,
        signal,
    }: { olderThanMs?: number; signal?: AbortSignal } = {}
): Promise<{ deleted: number }> {
    const files = await listUnitProfileFiles(campaignId);

    if (files.length === 0) return { deleted: 0 };

    const names = files.map((f) => f.name);

    const referenced = await prisma.$queryRaw<{ name: string }[]>`
        SELECT n.name FROM unnest(${names}::text[]) AS n(name)
        WHERE EXISTS (
            SELECT 1 FROM unit_profiles p
            WHERE position(n.name in p.gallery::text) > 0
               OR position(n.name in p.lore::text) > 0
               OR position(n.name in p.facts::text) > 0)
        OR EXISTS (
            SELECT 1 FROM unit_profiles_base b
            WHERE position(n.name in b.gallery::text) > 0
               OR position(n.name in b.lore::text) > 0
               OR position(n.name in b.facts::text) > 0)`;

    const orphans = pickOrphanLocationFiles(
        files,
        referenced.map((r) => r.name),
        Date.now(),
        olderThanMs
    );

    signal?.throwIfAborted();
    await removeUnitProfileObjects(campaignId, orphans);

    return { deleted: orphans.length };
}

export async function sweepAllOrphanUnitProfileFiles(signal?: AbortSignal) {
    const [units, profiles, released] = await Promise.all([
        prisma.unit.findMany({
            select: { campaignId: true },
            distinct: ['campaignId'],
        }),
        prisma.unitProfile.findMany({
            select: { campaignId: true },
            distinct: ['campaignId'],
        }),
        prisma.unitProfileRelease.findMany({
            select: { sourceCampaignId: true },
            distinct: ['sourceCampaignId'],
        }),
    ]);

    const campaignIds = new Set([
        ...units.map((r) => r.campaignId),
        ...profiles.map((r) => r.campaignId),
        ...released.map((r) => r.sourceCampaignId),
    ]);

    return sweepEach(
        campaignIds,
        sweepOrphanUnitProfileFiles,
        '[units] profile file',
        signal
    );
}
