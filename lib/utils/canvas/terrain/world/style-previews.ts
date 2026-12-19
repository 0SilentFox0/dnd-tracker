import { createTerrainAssetCache, loadTerrainAssets } from '../assets';
import { createTerrainRenderer } from '../renderer';

import { WORLD_MASK_COUNT, type WorldChannel, type WorldScale, worldSlot } from '@/lib/constants/terrain/world-channels';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyWorldScene } from '@/lib/utils/terrain/world/scene';
import type { AtlasTone, StampLook, TerrainScene, TerrainStyle } from '@/types/terrain';

export interface StylePreviewSpec {
    style: TerrainStyle;
    look: StampLook;
    tone: AtlasTone;
    scale: WorldScale;
}

export const STYLE_PREVIEW_PX = { w: 280, h: 176 } as const;

const SCENE_EDGE = { w: STYLE_PREVIEW_PX.w * 4, h: STYLE_PREVIEW_PX.h * 4 };

const MASK_EDGE = { w: 256, h: 160 };

export const stylePreviewKey = ({ style, look, tone, scale }: StylePreviewSpec) => `${style}|${look}|${tone}|${scale}`;

const TREES: readonly [number, number][] = [
    [0.3, 0.52],
    [0.36, 0.6],
    [0.28, 0.66],
    [0.42, 0.55],
    [0.34, 0.72],
    [0.24, 0.57],
];

const MOUNTAINS: readonly [number, number][] = [
    [0.6, 0.4],
    [0.7, 0.46],
];

export function stylePreviewScene({ style, look, tone, scale }: StylePreviewSpec): TerrainScene {
    const scene = emptyWorldScene(SCENE_EDGE, style, 7);

    const painted = look === 'painted';

    if (scale > 1) scene.worldScale = scale;

    scene.stampLook = look;
    scene.atlasTone = tone;

    const unit = SCENE_EDGE.w / 12;

    const shrink = Math.sqrt(scale);

    const trees = Array.from({ length: scale }, (_, k) =>
        TREES.map(([x, y], i): [number, number, number] => [x + 0.07 * k * (i % 2 ? 1 : -1), y + 0.05 * k * (i % 3 ? -1 : 1), i + k * TREES.length])
    ).flat();

    scene.stamps = [
        ...trees.map(([x, y, v]) => ({
            t: painted ? 'wm-tree-broadleaf' : 'tree',
            v,
            x: x * SCENE_EDGE.w,
            y: y * SCENE_EDGE.h,
            s: (unit * 0.5) / shrink,
            r: 0,
        })),
        ...MOUNTAINS.map(([x, y], i) => ({
            t: painted ? 'wm-mountain' : 'mountain',
            v: i,
            x: x * SCENE_EDGE.w,
            y: y * SCENE_EDGE.h,
            s: unit / shrink,
            r: 0,
        })),
    ];

    scene.paths = [
        {
            kind: 'river',
            pts: [
                [0.5 * SCENE_EDGE.w, 0.45 * SCENE_EDGE.h],
                [0.52 * SCENE_EDGE.w, 0.65 * SCENE_EDGE.h],
                [0.46 * SCENE_EDGE.w, 0.85 * SCENE_EDGE.h],
            ],
            w: unit * 0.12,
        },
    ];

    scene.labels = [{ text: 'Aldor', x: 0.5 * SCENE_EDGE.w, y: 0.25 * SCENE_EDGE.h, size: unit * 0.4, kind: 'region' }];

    return scene;
}

function fill(set: MaskSet, channel: WorldChannel, value: (x: number, y: number) => number): void {
    const { mask, channel: c } = worldSlot(channel);

    for (let y = 0; y < set.h; y++) {
        for (let x = 0; x < set.w; x++) set.data[mask][(y * set.w + x) * 4 + c] = value(x / set.w, y / set.h);
    }
}

/** Land with a rounded coast: an ellipse cut off on the right edge by sea. */
export function stylePreviewMasks(): MaskSet {
    const set = createMaskSet(MASK_EDGE.w, MASK_EDGE.h, WORLD_MASK_COUNT);

    fill(set, 'land', (x, y) => (Math.hypot((x - 0.45) / 0.55, (y - 0.55) / 0.5) < 1 ? 255 : 0));

    return set;
}

const shared = createTerrainAssetCache();

const cache = new Map<string, string>();

export function cachedStylePreviews(specs: readonly StylePreviewSpec[]): Map<string, string> {
    const out = new Map<string, string>();

    for (const spec of specs) {
        const key = stylePreviewKey(spec);

        const url = cache.get(key);

        if (url) out.set(key, url);
    }

    return out;
}

/** Renders each style variant on the fixed mini-scene (one GL context for the batch). */
export async function renderStylePreviews(specs: readonly StylePreviewSpec[]): Promise<Map<string, string>> {
    const missing = specs.filter((spec) => !cache.has(stylePreviewKey(spec)));

    if (missing.length > 0) {
        const canvas = document.createElement('canvas');

        canvas.width = STYLE_PREVIEW_PX.w;
        canvas.height = STYLE_PREVIEW_PX.h;

        const renderer = createTerrainRenderer(canvas);

        if (renderer) {
            try {
                const cacheForContext = { ...shared, textures: new Set<string>() };

                const out = document.createElement('canvas');

                out.width = STYLE_PREVIEW_PX.w;
                out.height = STYLE_PREVIEW_PX.h;

                const ctx = out.getContext('2d');

                for (const spec of missing) {
                    const scene = stylePreviewScene(spec);

                    if (!(await loadTerrainAssets(renderer, scene, cacheForContext, () => false)) || !ctx) break;

                    renderer.uploadMasks(stylePreviewMasks());
                    renderer.settle();

                    ctx.putImageData(renderer.readPixels(STYLE_PREVIEW_PX.w, STYLE_PREVIEW_PX.h), 0, 0);
                    cache.set(stylePreviewKey(spec), out.toDataURL('image/webp'));
                }
            } catch (error) {
                console.error('[terrain] style preview render failed', error);
            } finally {
                renderer.dispose();
                canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
            }
        }
    }

    return cachedStylePreviews(specs);
}

export function resetStylePreviewCache(): void {
    cache.clear();
}
