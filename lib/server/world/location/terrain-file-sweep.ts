import { LOCATION_ORPHAN_MIN_AGE_MS } from '@/lib/constants/campaign/world';
import { prisma } from '@/lib/db';
import { sweepEach } from '@/lib/server/cron/sweep-each';
import { pickOrphanLocationFiles } from '@/lib/server/world/location/file-sweep';
import { listTerrainFiles, removeTerrainObjects } from '@/lib/supabase/storage/world-map-storage';

/** Removes terrain mask and anim uploads that no terrain_art row references and that are old enough to be safe from open editors. */
export async function sweepOrphanTerrainFiles(
    campaignId: string,
    {
        olderThanMs = LOCATION_ORPHAN_MIN_AGE_MS,
        signal,
    }: { olderThanMs?: number; signal?: AbortSignal } = {}
): Promise<{ deleted: number }> {
    const files = await listTerrainFiles(campaignId);

    if (files.length === 0) return { deleted: 0 };

    const art = await prisma.terrainArt.findMany({
        where: { worldMap: { campaignId } },
        select: { scene: true, animUrl: true },
    });

    const referenced = art.map((a) => `${JSON.stringify(a.scene)} ${a.animUrl ?? ''}`);

    const orphans = pickOrphanLocationFiles(files, referenced, Date.now(), olderThanMs);

    signal?.throwIfAborted();

    if (orphans.length) await removeTerrainObjects(campaignId, orphans);

    return { deleted: orphans.length };
}

export async function sweepAllOrphanTerrainFiles(signal?: AbortSignal) {
    const maps = await prisma.worldMap.findMany({
        select: { campaignId: true },
        distinct: ['campaignId'],
    });

    return sweepEach(
        maps.map((m) => m.campaignId),
        sweepOrphanTerrainFiles,
        '[world] terrain file',
        signal
    );
}
