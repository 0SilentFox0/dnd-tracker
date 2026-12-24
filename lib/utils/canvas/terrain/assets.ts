import { recordTone } from './world/variant-tone';
import type { TerrainRenderer } from './renderer';

import { getMaterial } from '@/lib/constants/terrain';
import { SETTLEMENT_TEXTURE_FILES } from '@/lib/constants/terrain/settlement';
import { STAMP_CATALOG, stampImage, stampVariants } from '@/lib/constants/terrain/stamps';
import { stampLookOf, WORLD_TEXTURE_FILES } from '@/lib/constants/terrain/world-channels';
import { SPRITE_CATEGORY_PREFIX } from '@/lib/utils/canvas/terrain/settlement/painted/sprites';
import { loadImage } from '@/lib/utils/common/image-decode';
import { createRetryingLoader, type RetryingLoader } from '@/lib/utils/common/retrying-loader';
import { renderLookOf } from '@/lib/utils/terrain/settlement/oblique';
import { PAINTED_CATEGORIES } from '@/lib/utils/terrain/world/auto-stamps';
import { CARPET_CATEGORIES } from '@/lib/utils/terrain/world/carpet-sets';
import { WM_NATURE_CATEGORIES } from '@/lib/utils/terrain/world/painted-pick';
import type { TerrainScene } from '@/types/terrain';

export interface TerrainAssetCache {
    textures: Set<string>;
    stamps: Map<string, TexImageSource>;
    /** Stamp images on their way. */
    stampLoads: Map<string, Promise<void>>;
    loader: RetryingLoader<TexImageSource>;
}

export function createTerrainAssetCache(): TerrainAssetCache {
    return {
        textures: new Set(),
        stamps: new Map(),
        stampLoads: new Map(),
        loader: createRetryingLoader<TexImageSource>(loadImage),
    };
}

/** Files of the `st-*` settlement sprites; only a painted colour location uses them. */
export function settlementSpriteFiles(scene: TerrainScene): string[] {
    if (scene.mode !== 'location' || renderLookOf(scene) !== 'painted') return [];

    return Object.entries(STAMP_CATALOG[scene.style])
        .filter(([cat]) => cat.startsWith(SPRITE_CATEGORY_PREFIX))
        .flatMap(([, def]) => def.variants);
}

const filesOf = ({ style, stamps }: TerrainScene) => stamps.flatMap((s) => stampImage(style, s)?.file ?? []);

function loadStamp(name: string, cache: TerrainAssetCache): Promise<void> {
    const running = cache.stampLoads.get(name);

    if (running) return running;

    const load = loadImage(name)
        .then((img) => {
            cache.stamps.set(name, img);
            recordTone(name, img);
        })
        // skipped stamps simply do not render
        .catch(() => undefined)
        .finally(() => cache.stampLoads.delete(name));

    cache.stampLoads.set(name, load);

    return load;
}

/** Loads the images of placed stamps; null when all of them are there. */
export function loadPlacedStamps(scene: TerrainScene, cache: TerrainAssetCache): Promise<unknown> | null {
    const missing = [...new Set(filesOf(scene))].filter((name) => !cache.stamps.has(name));

    return missing.length > 0 ? Promise.all(missing.map((name) => loadStamp(name, cache))) : null;
}

/** Uploads missing textures and stamps for `scene` into `renderer`; returns false when cancelled midway. */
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
            : scene.mode === 'location'
              ? [
                    ...Object.entries(SETTLEMENT_TEXTURE_FILES),
                    ...scene.materials.map((id): [string, string] => [getMaterial(id).look[scene.style].texture, getMaterial(id).look[scene.style].texture]),
                    ...settlementSpriteFiles(scene).map((file): [string, string] => [file, file]),
                ]
              : [scene.base, ...scene.materials].map((id) => {
                    const key = getMaterial(id).look[scene.style].texture;

                    return [key, key];
                })
    );

    const fresh = [...sources.keys()].filter((key) => !cache.textures.has(key));

    const loaded = new Map<string, TexImageSource>();

    await Promise.all([
        renderer.warm(scene),
        ...fresh.map(async (key) => {
            // a missing texture keeps the flat fallback and is retried with backoff
            const image = await cache.loader.get(sources.get(key) ?? key);

            if (image) loaded.set(key, image);
        }),
    ]);

    if (cancelled()) return false;

    renderer.setScene(scene, loaded);

    for (const key of loaded.keys()) cache.textures.add(key);

    const names = new Set(filesOf(scene));

    if (scene.mode === 'world' && stampLookOf(scene) === 'painted') {
        [...PAINTED_CATEGORIES, ...WM_NATURE_CATEGORIES, ...CARPET_CATEGORIES].forEach((cat) => stampVariants(scene.style, cat).forEach((file) => names.add(file)));
    }

    await Promise.all([...names].filter((name) => !cache.stamps.has(name)).map((name) => loadStamp(name, cache)));

    if (cancelled()) return false;

    renderer.setStamps(scene.stamps, cache.stamps);

    return true;
}
