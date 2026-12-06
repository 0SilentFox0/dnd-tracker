import { prisma } from '@/lib/db';
import { removeLocationFiles } from '@/lib/supabase/world-map-storage';

/** Removes a location upload unless a page still uses it as banner, gallery item or inline image. */
export async function discardUnusedLocationFile(
    campaignId: string,
    url: string
) {
    const used = await prisma.worldLocationPage.count({
        where: {
            OR: [{ bannerUrl: url }, { gallery: { array_contains: url } }],
            AND: [
                {
                    OR: [
                        { marker: { map: { campaignId } } },
                        { enemyPin: { map: { campaignId } } },
                    ],
                },
            ],
        },
    });

    if (used > 0) return;

    const inline = await prisma.$queryRaw<{ n: number }[]>`
        SELECT 1 AS n FROM world_location_pages p
        LEFT JOIN world_markers m ON m.id = p."markerId"
        LEFT JOIN world_enemy_pins e ON e.id = p."enemyPinId"
        JOIN world_maps w ON w.id = COALESCE(m."mapId", e."mapId")
        WHERE w."campaignId" = ${campaignId}
        AND (position(${url} in p.lore::text) > 0
          OR position(${url} in p.facts::text) > 0
          OR position(${url} in p.inside::text) > 0)
        LIMIT 1`;

    if (!inline?.length) await removeLocationFiles(campaignId, [url]);
}
