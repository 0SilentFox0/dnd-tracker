import { LOCATION_ORPHAN_MIN_AGE_MS } from '@/lib/constants/campaign/world';
import { prisma } from '@/lib/db';
import { sweepEach } from '@/lib/server/cron/sweep-each';
import { campaignLocationPagesFrom } from '@/lib/server/world/location/file-discard';
import {
    listLocationFiles,
    removeLocationObjects,
} from '@/lib/supabase/storage/world-map-storage';

const OBJECT_NAME = /[a-f0-9]{32}\.[a-z]+/g;

export type LocationFileInfo = { name: string; createdAt: number };

export function pickOrphanLocationFiles(
    files: LocationFileInfo[],
    referencedText: string[],
    now: number,
    olderThanMs: number
): string[] {
    const referenced = new Set(
        referencedText.flatMap((t) => t.match(OBJECT_NAME) ?? [])
    );

    return files
        .filter(
            (f) => !referenced.has(f.name) && now - f.createdAt >= olderThanMs
        )
        .map((f) => f.name);
}

/** Removes campaign location uploads that no page references and that are old enough to be safe from undo and open drafts. */
export async function sweepOrphanLocationFiles(
    campaignId: string,
    {
        olderThanMs = LOCATION_ORPHAN_MIN_AGE_MS,
        signal,
    }: { olderThanMs?: number; signal?: AbortSignal } = {}
): Promise<{ deleted: number }> {
    const files = await listLocationFiles(campaignId);

    if (files.length === 0) return { deleted: 0 };

    const names = files.map((f) => f.name);

    const referenced = await prisma.$queryRaw<{ name: string }[]>`
        SELECT n.name FROM unnest(${names}::text[]) AS n(name)
        WHERE EXISTS (
            SELECT 1 ${campaignLocationPagesFrom(campaignId)}
            AND (position(n.name in p."bannerUrl") > 0
              OR position(n.name in p.gallery::text) > 0
              OR position(n.name in p.lore::text) > 0
              OR position(n.name in p.facts::text) > 0
              OR position(n.name in p.inside::text) > 0))`;

    const orphans = pickOrphanLocationFiles(
        files,
        referenced.map((r) => r.name),
        Date.now(),
        olderThanMs
    );

    signal?.throwIfAborted();
    await removeLocationObjects(campaignId, orphans);

    return { deleted: orphans.length };
}

export async function sweepAllOrphanLocationFiles(signal?: AbortSignal) {
    const maps = await prisma.worldMap.findMany({
        select: { campaignId: true },
        distinct: ['campaignId'],
    });

    return sweepEach(
        maps.map((m) => m.campaignId),
        sweepOrphanLocationFiles,
        '[world] location file',
        signal
    );
}
