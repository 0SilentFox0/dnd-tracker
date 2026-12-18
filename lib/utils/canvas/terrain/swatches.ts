import { createTerrainAssetCache, loadTerrainAssets } from './assets';
import { createTerrainRenderer } from './renderer';

import { emptyScene } from '@/lib/utils/terrain/scene';
import type { MaterialId, TerrainStyle } from '@/types/terrain';

// Both layer textures tile at 256 scene px, so a 256-unit scene rendered at `px` shows exactly one tile.
const TILE = 256;

const shared = createTerrainAssetCache();

const cache = new Map<string, string>();

const keyOf = (style: TerrainStyle, id: MaterialId) => `${style}:${id}`;

export function cachedSwatches(ids: readonly MaterialId[], style: TerrainStyle): Map<MaterialId, string> {
    const out = new Map<MaterialId, string>();

    for (const id of ids) {
        const url = cache.get(keyOf(style, id));

        if (url) out.set(id, url);
    }

    return out;
}

/** Renders each material's base layer with the real terrain renderer (one GL context for the batch). */
export async function renderMaterialSwatches(
    ids: readonly MaterialId[],
    style: TerrainStyle,
    px = 96
): Promise<Map<MaterialId, string>> {
    const missing = ids.filter((id) => !cache.has(keyOf(style, id)));

    if (missing.length > 0) {
        const canvas = document.createElement('canvas');

        canvas.width = px;
        canvas.height = px;

        const renderer = createTerrainRenderer(canvas);

        if (renderer) {
            try {
                // textures belong to one GL context, so only the image caches are shared
                const cacheForContext = { ...shared, textures: new Set<string>() };

                const out = document.createElement('canvas');

                out.width = px;
                out.height = px;

                const ctx = out.getContext('2d');

                for (const id of missing) {
                    const scene = emptyScene('location', { w: TILE, h: TILE }, style, 7, id);

                    if (!(await loadTerrainAssets(renderer, scene, cacheForContext, () => false)) || !ctx) break;

                    ctx.putImageData(renderer.readPixels(px, px), 0, 0);
                    cache.set(keyOf(style, id), out.toDataURL('image/webp'));
                }
            } catch {
                // callers fall back to the raw texture
            } finally {
                renderer.dispose();
                canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
            }
        }
    }

    return cachedSwatches(ids, style);
}

export function resetSwatchCache(): void {
    cache.clear();
}
