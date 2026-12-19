import { createTerrainAssetCache, loadTerrainAssets } from './assets';
import { createTerrainRenderer } from './renderer';

import { getMaterial } from '@/lib/constants/terrain';
import { emptyScene } from '@/lib/utils/terrain/scene';
import type { MaterialId, TerrainMode, TerrainScene, TerrainStyle } from '@/types/terrain';

// Both layer textures tile at 256 scene px, so a 256-unit scene rendered at `px` shows exactly one tile.
const TILE = 256;

const shared = createTerrainAssetCache();

const cache = new Map<string, string>();

const keyOf = (style: TerrainStyle, id: MaterialId, mode: TerrainMode) => `${mode === 'location' ? 'location' : 'base'}:${style}:${id}`;

/** One-material scene for the GL path: just the base layer, no settlement. */
export function materialSwatchScene(id: MaterialId, style: TerrainStyle): TerrainScene {
    return emptyScene('battle', { w: TILE, h: TILE }, style, 7, id);
}

export function cachedSwatches(ids: readonly MaterialId[], style: TerrainStyle, mode: TerrainMode = 'battle'): Map<MaterialId, string> {
    const out = new Map<MaterialId, string>();

    for (const id of ids) {
        const url = cache.get(keyOf(style, id, mode));

        if (url) out.set(id, url);
    }

    return out;
}

// The location renderer paints materials only through masks over a settlement, so its tiles draw the layer texture directly.
async function renderLocationSwatches(ids: readonly MaterialId[], style: TerrainStyle, px: number): Promise<void> {
    for (const id of ids) {
        try {
            const look = getMaterial(id).look[style];

            const image = style === 'ink' ? null : await shared.loader.get(look.texture);

            const out = document.createElement('canvas');

            out.width = px;
            out.height = px;

            const ctx = out.getContext('2d');

            if (!ctx) continue;

            ctx.fillStyle = look.palette[0];
            ctx.fillRect(0, 0, px, px);

            if (image) ctx.drawImage(image as CanvasImageSource, 0, 0, px, px);

            cache.set(keyOf(style, id, 'location'), out.toDataURL('image/webp'));
        } catch {
            // callers fall back to the raw texture
        }
    }
}

/** Renders each material's base layer (real terrain renderer, one GL context per batch; location mode draws the texture). */
export async function renderMaterialSwatches(
    ids: readonly MaterialId[],
    style: TerrainStyle,
    px = 96,
    mode: TerrainMode = 'battle'
): Promise<Map<MaterialId, string>> {
    const missing = ids.filter((id) => !cache.has(keyOf(style, id, mode)));

    if (missing.length > 0 && mode === 'location') await renderLocationSwatches(missing, style, px);
    else if (missing.length > 0) {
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
                    const scene = materialSwatchScene(id, style);

                    if (!(await loadTerrainAssets(renderer, scene, cacheForContext, () => false)) || !ctx) break;

                    ctx.putImageData(renderer.readPixels(px, px), 0, 0);
                    cache.set(keyOf(style, id, mode), out.toDataURL('image/webp'));
                }
            } catch {
                // callers fall back to the raw texture
            } finally {
                renderer.dispose();
                canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
            }
        }
    }

    return cachedSwatches(ids, style, mode);
}

export function resetSwatchCache(): void {
    cache.clear();
}
