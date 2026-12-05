import { prisma } from '@/lib/db';
import { removeLocationFiles } from '@/lib/supabase/world-map-storage';

/** Removes a location upload unless a page still uses it as its banner. */
export async function discardUnusedLocationFile(
    campaignId: string,
    url: string
) {
    const used = await prisma.worldLocationPage.count({
        where: { bannerUrl: url, marker: { map: { campaignId } } },
    });

    if (used === 0) await removeLocationFiles(campaignId, [url]);
}
