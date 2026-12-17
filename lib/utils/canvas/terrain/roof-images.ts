import { getMaterial, TERRAIN_MATERIALS } from '@/lib/constants/terrain';
import type { TerrainScene } from '@/types/terrain';

export async function loadRoofImages(
    scene: TerrainScene,
    cache: Map<string, TexImageSource>,
    load: (key: string) => Promise<TexImageSource | null | undefined>
): Promise<void> {
    const roofs = new Set((scene.buildings ?? []).map((b) => b.roof));

    await Promise.all(
        [...roofs]
            .filter((id) => !cache.has(id) && id in TERRAIN_MATERIALS)
            .map(async (id) => {
                const image = await load(getMaterial(id).look[scene.style].texture);

                if (image) cache.set(id, image);
            })
    );
}
