import { prisma } from '@/lib/db';
import type { WorldMarker } from '@/types/campaign/world';

/**
 * Banner addresses by marker id, hidden places included: whoever attaches them to markers for a player
 * has to pass those markers through `buildWorldView`, which keeps the ones whose page opens for the viewer.
 */
export async function bannersOf(mapIds: string[]): Promise<Map<string, string>> {
    if (mapIds.length === 0) return new Map();

    const rows = await prisma.worldLocationPage.findMany({
        where: { marker: { mapId: { in: mapIds } }, bannerUrl: { not: null } },
        select: { markerId: true, bannerUrl: true },
    });

    return new Map(
        rows.flatMap(({ markerId, bannerUrl }) =>
            markerId && bannerUrl ? [[markerId, bannerUrl] as const] : []
        )
    );
}

export const withBanners = (
    markers: WorldMarker[],
    banners: Map<string, string>
): WorldMarker[] =>
    markers.map((marker) => {
        const bannerUrl = banners.get(marker.id);

        return bannerUrl ? { ...marker, bannerUrl } : marker;
    });
