import { prisma } from '@/lib/db';

// A bake is stale once the map image was replaced afterwards, so its anim must not be served.
export async function terrainAnimUrlFor(
    mapId: string,
    imageUrl: string | null | undefined
): Promise<string | undefined> {
    const art = await prisma.terrainArt.findUnique({
        where: { worldMapId: mapId },
        select: { animUrl: true, bakedUrl: true },
    });

    return art?.animUrl && art.bakedUrl && art.bakedUrl === imageUrl ? art.animUrl : undefined;
}
