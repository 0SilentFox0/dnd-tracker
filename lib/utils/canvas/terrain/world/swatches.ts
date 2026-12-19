import { createTerrainAssetCache, loadTerrainAssets } from '../assets';
import { createTerrainRenderer } from '../renderer';

import {
    type GroundChannel,
    type NatureBrush,
    WATER_CHANNELS,
    type WaterChannel,
    WORLD_FX_CHANNELS,
    WORLD_MASK_COUNT,
    WORLD_REF_EDGE,
    type WorldChannel,
    type WorldFxChannel,
    type WorldScale,
    worldSlot,
} from '@/lib/constants/terrain/world-channels';
import { stormFlash } from '@/lib/utils/canvas/terrain/world/fx2-glsl';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';
import type { StampLook, TerrainStyle } from '@/types/terrain';

export type WorldSwatchId =
    | GroundChannel
    | WaterChannel
    | WorldFxChannel
    | NatureBrush
    | 'grass'
    | 'sea'
    | 'shape-land'
    | 'shape-sea'
    | 'road-tract'
    | 'road-trail'
    | 'river';

const MASK_EDGE = 256;

const FX_BASE: Record<WorldFxChannel, WorldChannel> = {
    blizzard: 'snow',
    hell: 'volcanic',
    fog: 'land',
    storm: 'land',
    sandstorm: 'desert',
    arcane: 'glowmoss',
    cloud: 'land',
};

const isFx = (id: string): id is WorldFxChannel => (WORLD_FX_CHANNELS as readonly string[]).includes(id);

const PATH_SWATCHES = ['road-tract', 'road-trail', 'river'] as const;

const isPathSwatch = (id: string): id is (typeof PATH_SWATCHES)[number] => (PATH_SWATCHES as readonly string[]).includes(id);

const FX_TIME = 3;

/** Effect tiles show a ~300 ref-px window at x1 so particles and banks keep their real size. */
export const FX_SWATCH = { worldScale: 1, refWindow: 300 } as const;

const STORM_TIME = 0.1;

export function fxSwatchTime(id: WorldFxChannel): number {
    return id === 'storm' && stormFlash(STORM_TIME, { x: 0, y: 0 }) > 0 ? STORM_TIME : FX_TIME;
}

export function worldSwatchScene(id: WorldSwatchId, style: TerrainStyle, worldScale: WorldScale, px = 96, look: StampLook = 'painted') {
    const fx = isFx(id);

    const edge = fx ? Math.round((WORLD_REF_EDGE * px) / FX_SWATCH.refWindow) : px * 4;

    const scene = emptyWorldScene({ w: edge, h: edge }, style, 7);

    const scale = fx ? FX_SWATCH.worldScale : worldScale;

    if (scale > 1) scene.worldScale = scale;

    scene.stampLook = look;

    if (isPathSwatch(id)) {
        const river = id === 'river';

        const w = edge * (river ? 0.05 : 0.035);

        const pts: [number, number][] = [0, 0.25, 0.5, 0.75, 1].map((t) => [
            edge * (0.1 + 0.8 * t),
            edge * (0.5 + 0.12 * Math.sin(t * Math.PI * 2)),
        ]);

        scene.paths = [
            {
                kind: river ? 'river' : 'road',
                pts,
                w,
                ...(river ? { ws: pts.map((_, i) => w * (1 + i / (pts.length - 1))) } : { style: id === 'road-trail' ? 'trail' : 'tract' }),
            },
        ];
    }

    return scene;
}

const shared = createTerrainAssetCache();

const cache = new Map<string, string>();

const keyOf = (style: TerrainStyle, scale: number, look: StampLook, id: WorldSwatchId) =>
    `${style}:${scale}:${look}:${id}`;

export function cachedWorldSwatches(
    ids: readonly WorldSwatchId[],
    style: TerrainStyle,
    scale: number,
    look: StampLook = 'painted'
): Map<WorldSwatchId, string> {
    const out = new Map<WorldSwatchId, string>();

    for (const id of ids) {
        const url = cache.get(keyOf(style, scale, look, id));

        if (url) out.set(id, url);
    }

    return out;
}

function fill(set: MaskSet, channel: WorldChannel, value: (x: number, y: number) => number): void {
    const { mask, channel: c } = worldSlot(channel);

    for (let y = 0; y < set.h; y++) {
        for (let x = 0; x < set.w; x++) set.data[mask][(y * set.w + x) * 4 + c] = value(x / set.w, y / set.h);
    }
}

const FULL = () => 255;

const blob = (cx: number, cy: number, r: number) => (x: number, y: number) =>
    Math.hypot(x - cx, y - cy) < r ? 255 : 0;

export function worldSwatchMasks(id: WorldSwatchId): MaskSet {
    const set = createMaskSet(MASK_EDGE, MASK_EDGE, WORLD_MASK_COUNT);

    if ((WATER_CHANNELS as readonly string[]).includes(id)) {
        fill(set, id as WorldChannel, FULL);
    } else if (id === 'sea') {
        return set;
    } else if (id === 'shape-land') {
        fill(set, 'land', blob(0.5, 0.5, 0.47));
    } else if (id === 'shape-sea') {
        fill(set, 'land', blob(0.92, 0.92, 0.3));
    } else {
        fill(set, 'land', FULL);

        if (isFx(id)) {
            fill(set, FX_BASE[id], FULL);
            fill(set, id, FULL);
        } else if (id !== 'grass' && !isPathSwatch(id)) {
            fill(set, id, FULL);
        }
    }

    return set;
}

/** Renders each tool option with the real world renderer (one GL context for the batch). */
export async function renderWorldSwatches(
    items: readonly WorldSwatchId[],
    style: TerrainStyle,
    worldScale: WorldScale,
    px = 96,
    look: StampLook = 'painted'
): Promise<Map<WorldSwatchId, string>> {
    const missing = items.filter((id) => !cache.has(keyOf(style, worldScale, look, id)));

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
                    const scene = worldSwatchScene(id, style, worldScale, px, look);

                    if (!(await loadTerrainAssets(renderer, scene, cacheForContext, () => false)) || !ctx) break;

                    renderer.uploadMasks(worldSwatchMasks(id));
                    renderer.settle();

                    ctx.putImageData(
                        renderer.readPixels(px, px, isFx(id) ? { anim: true, time: fxSwatchTime(id) } : undefined),
                        0,
                        0
                    );
                    cache.set(keyOf(style, worldScale, look, id), out.toDataURL('image/webp'));
                }
            } catch (error) {
                console.error('[terrain] world swatch render failed', error);
            } finally {
                renderer.dispose();
                canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
            }
        }
    }

    return cachedWorldSwatches(items, style, worldScale, look);
}

export function resetWorldSwatchCache(): void {
    cache.clear();
}
