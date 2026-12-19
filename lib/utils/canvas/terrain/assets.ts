import { recordTone } from './world/variant-tone';
import type { TerrainRenderer } from './renderer';
import { loadRoofImages } from './roof-images';

import { getMaterial } from '@/lib/constants/terrain';
import { stampImage, stampVariants } from '@/lib/constants/terrain/stamps';
import { stampLookOf, WORLD_TEXTURE_FILES } from '@/lib/constants/terrain/world-channels';
import { loadImage } from '@/lib/utils/common/image-decode';
import { createRetryingLoader, type RetryingLoader } from '@/lib/utils/common/retrying-loader';
import { buildingInstances } from '@/lib/utils/terrain/buildings/render-data';
import { PAINTED_CATEGORIES } from '@/lib/utils/terrain/world/auto-stamps';
import { CARPET_CATEGORIES } from '@/lib/utils/terrain/world/carpet-sets';
import { WM_NATURE_CATEGORIES } from '@/lib/utils/terrain/world/painted-pick';
import type { TerrainScene } from '@/types/terrain';

export interface TerrainAssetCache {
    textures: Set<string>;
    stamps: Map<string, TexImageSource>;
    roofs: Map<string, TexImageSource>;
    loader: RetryingLoader<TexImageSource>;
}

export function createTerrainAssetCache(): TerrainAssetCache {
    return {
        textures: new Set(),
        stamps: new Map(),
        roofs: new Map(),
        loader: createRetryingLoader<TexImageSource>(loadImage),
    };
}

/** Uploads missing textures, stamps and roofs for `scene` into `renderer`; returns false when cancelled midway. */
export async function loadTerrainAssets(
    renderer: TerrainRenderer,
    scene: TerrainScene,
    cache: TerrainAssetCache,
    cancelled: () => boolean
): Promise<boolean> {
    // world textures are keyed by file name (the pass looks them up that way), materials by path
    const sources = new Map<string, string>(
        scene.mode === 'world'
            ? WORLD_TEXTURE_FILES.map((name) => [name, `/assets/textures/${name}.webp`])
            : [scene.base, ...scene.materials].map((id) => {
                  const key = getMaterial(id).look[scene.style].texture;

                  return [key, key];
              })
    );

    const fresh = [...sources.keys()].filter((key) => !cache.textures.has(key));

    const loaded = new Map<string, TexImageSource>();

    await Promise.all(
        fresh.map(async (key) => {
            // a missing texture keeps the flat fallback and is retried with backoff
            const image = await cache.loader.get(sources.get(key) ?? key);

            if (image) loaded.set(key, image);
        })
    );

    if (cancelled()) return false;

    renderer.setScene(scene, loaded);

    for (const key of loaded.keys()) cache.textures.add(key);

    const names = new Set(scene.stamps.flatMap((s) => stampImage(scene.style, s)?.file ?? []));

    if (scene.mode === 'world' && stampLookOf(scene) === 'painted') {
        [...PAINTED_CATEGORIES, ...WM_NATURE_CATEGORIES, ...CARPET_CATEGORIES].forEach((cat) => stampVariants(scene.style, cat).forEach((file) => names.add(file)));
    }

    await Promise.all(
        [...names]
            .filter((name) => !cache.stamps.has(name))
            .map(async (name) => {
                try {
                    const img = await loadImage(name);

                    cache.stamps.set(name, img);
                    recordTone(name, img);
                } catch {
                    // skipped stamps simply do not render
                }
            })
    );

    if (cancelled()) return false;

    await loadRoofImages(scene, cache.roofs, (key) => cache.loader.get(key));

    if (cancelled()) return false;

    renderer.setStamps(scene.stamps, cache.stamps);
    renderer.setBuildings(buildingInstances(scene.buildings ?? [], scene.style), cache.roofs);

    return true;
}
