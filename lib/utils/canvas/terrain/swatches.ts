import { createTerrainAssetCache, loadTerrainAssets } from './assets';
import { createTerrainRenderer } from './renderer';

import { getMaterial } from '@/lib/constants/terrain';
import { drawInkWash } from '@/lib/utils/canvas/terrain/ink-wash';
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

/** Same texture as the ground it resembles, so linear materials show as a diagonal band over the surroundings. */
function drawBand(ctx: CanvasRenderingContext2D, surface: () => void, palette: readonly string[], px: number, bank: string): void {
    ctx.fillStyle = bank;
    ctx.fillRect(0, 0, px, px);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(px * 0.3, 0);
    ctx.lineTo(px * 0.75, 0);
    ctx.lineTo(px * 0.7, px);
    ctx.lineTo(px * 0.25, px);
    ctx.closePath();
    ctx.clip();
    surface();
    ctx.restore();

    ctx.strokeStyle = palette[2] ?? palette[0];
    ctx.lineWidth = Math.max(1, px / 48);
    ctx.beginPath();
    ctx.moveTo(px * 0.3, 0);
    ctx.lineTo(px * 0.25, px);
    ctx.moveTo(px * 0.75, 0);
    ctx.lineTo(px * 0.7, px);
    ctx.stroke();
}

function drawPier(ctx: CanvasRenderingContext2D, px: number): void {
    const plank = Math.max(2, Math.round(px / 12));

    ctx.fillStyle = '#7a5a36';
    ctx.fillRect(0, 0, px * 0.28, px);
    ctx.strokeStyle = '#4a361f';
    ctx.lineWidth = Math.max(1, px / 64);

    for (let y = 0; y < px; y += plank) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(px * 0.28, y);
        ctx.stroke();
    }
}

// The location renderer paints materials only through masks over a settlement, so its tiles draw the layer texture directly.
async function renderLocationSwatches(ids: readonly MaterialId[], style: TerrainStyle, px: number): Promise<void> {
    for (const id of ids) {
        try {
            const look = getMaterial(id).look[style];

            const source = (await shared.loader.get(look.texture)) as CanvasImageSource | null;

            const out = document.createElement('canvas');

            out.width = px;
            out.height = px;

            const ctx = out.getContext('2d');

            if (!ctx) continue;

            const surface = () => {
                const texture = () => void (source && ctx.drawImage(source, 0, 0, px, px));

                if (style === 'ink') return drawInkWash(ctx, look.palette[0], { w: px, h: px }, texture);

                ctx.fillStyle = look.palette[0];
                ctx.fillRect(0, 0, px, px);
                texture();
            };

            if (id === 'river' || id === 'road-dirt') drawBand(ctx, surface, look.palette, px, getMaterial('grass').look[style].palette[0]);
            else {
                surface();

                if (id === 'harbor-water') drawPier(ctx, px);
            }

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
