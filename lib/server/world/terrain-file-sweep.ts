import { LOCATION_ORPHAN_MIN_AGE_MS } from '@/lib/constants/world';
import { prisma } from '@/lib/db';
import { pickOrphanLocationFiles } from '@/lib/server/world/location-file-sweep';
import { listTerrainFiles, removeTerrainObjects } from '@/lib/supabase/world-map-storage';
import { logger } from '@/lib/utils/common/logger';

/** Removes terrain mask and anim uploads that no terrain_art row references and that are old enough to be safe from open editors. */
export async function sweepOrphanTerrainFiles(
    campaignId: string,
    { olderThanMs = LOCATION_ORPHAN_MIN_AGE_MS } = {}
): Promise<{ deleted: number }> {
    const files = await listTerrainFiles(campaignId);

    if (files.length === 0) return { deleted: 0 };

    const art = await prisma.terrainArt.findMany({
        where: { worldMap: { campaignId } },
        select: { scene: true, animUrl: true },
    });

    const referenced = art.map((a) => `${JSON.stringify(a.scene)} ${a.animUrl ?? ''}`);

    const orphans = pickOrphanLocationFiles(files, referenced, Date.now(), olderThanMs);

    if (orphans.length) await removeTerrainObjects(campaignId, orphans);

    return { deleted: orphans.length };
}

export async function sweepAllOrphanTerrainFiles(): Promise<{ terrainFilesDeleted: number }> {
    const maps = await prisma.worldMap.findMany({
        select: { campaignId: true },
        distinct: ['campaignId'],
    });

    let terrainFilesDeleted = 0;

    for (const { campaignId } of maps) {
        const { deleted } = await sweepOrphanTerrainFiles(campaignId).catch((err) => {
            logger.warn('[world] terrain file sweep failed', { campaignId }, err);

            return { deleted: 0 };
        });

        terrainFilesDeleted += deleted;
    }

    return { terrainFilesDeleted };
}
