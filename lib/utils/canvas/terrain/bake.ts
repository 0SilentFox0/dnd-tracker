import { animKindOf, getMaterial } from '@/lib/constants/terrain';
import { ANIM_MASK_MAX_PX, atlasToneOf, stampLookOf, worldScaleOf } from '@/lib/constants/terrain/world-channels';
import { MAX_WORLD_MAP_BYTES, WORLD_MAP_UPLOAD_QUALITY } from '@/lib/constants/world';
import { BAKE } from '@/lib/utils/battle/map-art/bake-size';
import { encodeOpaqueImage } from '@/lib/utils/canvas/encode-opaque';
import { defaultCreateCanvas } from '@/lib/utils/canvas/map-art/bake';
import { encodeMaskPng } from '@/lib/utils/canvas/terrain/png';
import type { TerrainRenderer } from '@/lib/utils/canvas/terrain/renderer';
import { settlementAnimMaskPixels } from '@/lib/utils/canvas/terrain/settlement/anim-mask';
import { groundWaterExtra } from '@/lib/utils/canvas/terrain/settlement/ground-masks';
import type { SettlementBake } from '@/lib/utils/canvas/terrain/settlement/pass';
import { waterField } from '@/lib/utils/canvas/terrain/settlement/water-tex';
import { loadLabelFonts } from '@/lib/utils/canvas/terrain/world/labels';
import { riverCover } from '@/lib/utils/canvas/terrain/world/river-cover';
import { type BakeStep,bakeSteps } from '@/lib/utils/terrain/bake-size';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { materialSlot } from '@/lib/utils/terrain/scene';
import { worldAnimMaskPixels } from '@/lib/utils/terrain/world/anim-mask';
import { isWorldChannelScene } from '@/lib/utils/terrain/world/scene';
import type { TerrainScene } from '@/types/terrain';

export { ANIM_MASK_MAX_PX };

export class TerrainBakeTooLarge extends Error {
    constructor() {
        super('terrain bake exceeds the size limit at every step');
        this.name = 'TerrainBakeTooLarge';
    }
}

/** `read` gives the pixels anew every time: an encoder may take them over. */
export type FrameEncoder = (read: () => ImageData, quality: number) => Promise<Blob>;

export interface BakeInput {
    renderer: TerrainRenderer;
    scene: TerrainScene;
    masks: MaskSet;
    steps?: BakeStep[];
    encode?: FrameEncoder;
}

export interface BakeOutput {
    blob: Blob;
    w: number;
    h: number;
    step: number;
}

export const encodeWebp: FrameEncoder = (read, quality) => {
    const image = read();

    const canvas = defaultCreateCanvas(image.width, image.height);

    canvas.ctx.putImageData(image, 0, 0);

    return encodeOpaqueImage(canvas, quality);
};

// Textures and stamps must already be loaded in the renderer; scene and masks are refreshed here.
export async function bakeTerrainImage(input: BakeInput): Promise<BakeOutput> {
    const { renderer, scene, masks, encode = encodeWebp } = input;

    const steps = input.steps ?? bakeSteps(scene.mode, scene.size, scene.battle);

    const battle = scene.mode === 'battle';

    const maxBytes = battle ? BAKE.maxBytes : MAX_WORLD_MAP_BYTES;

    const quality = battle ? BAKE.quality : WORLD_MAP_UPLOAD_QUALITY;

    renderer.setScene(scene, new Map());
    await renderer.prepareBake(masks);

    if (scene.mode === 'world' && scene.labels.length > 0) await loadLabelFonts();

    for (let i = 0; i < steps.length; i++) {
        const { w, h } = steps[i];

        const blob = await encode(() => renderer.readPixels(w, h), quality);

        if (blob.size <= maxBytes) return { blob, w, h, step: i };
    }

    throw new TerrainBakeTooLarge();
}

/**
 * R = coverage of any animated material (kept for readers that want one mask), G = water-like, B = lava-like
 * (`animKindOf`); alpha 255. Per-kind channels let the battle map give each kind its own texture and speed.
 */
export function animMaskPixels(
    scene: TerrainScene,
    set: MaskSet,
): { w: number; h: number; rgba: Uint8ClampedArray } | null {
    const slots = scene.materials.flatMap((id, index) => {
        const kind = animKindOf(getMaterial(id));

        return kind ? [{ ...materialSlot(index), kind }] : [];
    });

    const usable = slots.filter((s) => set.data[s.mask]);

    const baseKind = animKindOf(getMaterial(scene.base));

    const baseAnimated = !!baseKind;

    if (usable.length === 0 && !baseAnimated) return null;

    const covering = baseAnimated
        ? scene.materials.map((_, i) => materialSlot(i)).filter((s) => set.data[s.mask])
        : [];

    const scale = Math.min(1, ANIM_MASK_MAX_PX / Math.max(set.w, set.h));

    const w = Math.max(1, Math.round(set.w * scale));

    const h = Math.max(1, Math.round(set.h * scale));

    const rgba = new Uint8ClampedArray(w * h * 4);

    for (let y = 0; y < h; y++) {
        const sy = Math.min(set.h - 1, Math.floor(y / scale));

        for (let x = 0; x < w; x++) {
            const sx = Math.min(set.w - 1, Math.floor(x / scale));

            const o = (y * w + x) * 4;

            for (const slot of usable) {
                const value = set.data[slot.mask][(sy * set.w + sx) * 4 + slot.channel];

                const ch = slot.kind === 'water' ? 1 : 2;

                rgba[o] = Math.max(rgba[o], value);
                rgba[o + ch] = Math.max(rgba[o + ch], value);
            }

            if (baseKind) {
                let covered = 0;

                for (const slot of covering) {
                    covered = Math.max(covered, set.data[slot.mask][(sy * set.w + sx) * 4 + slot.channel]);
                }

                const fill = 255 - covered;

                const ch = baseKind === 'water' ? 1 : 2;

                rgba[o] = Math.max(rgba[o], fill);
                rgba[o + ch] = Math.max(rgba[o + ch], fill);
            }

            rgba[o + 3] = 255;
        }
    }

    return { w, h, rgba };
}

/** `baked`: what the renderer knows after `readPixels`; without it the water is computed anew. */
export async function bakeAnimMask(scene: TerrainScene, set: MaskSet, baked?: SettlementBake): Promise<Blob | null> {
    if (scene.mode === 'location' && scene.settlement) {
        const water = baked ? baked.water : waterField(scene.settlement, groundWaterExtra(scene, set) ?? undefined);

        const pixels = settlementAnimMaskPixels(scene.settlement, scene.style, water, baked?.topAlpha);

        return pixels ? encodeMaskPng(pixels.rgba, pixels.w, pixels.h) : null;
    }

    if (isWorldChannelScene(scene)) {
        const seaRivers = scene.style === 'color' && stampLookOf(scene) === 'painted';

        const world = worldAnimMaskPixels(set, scene.style, worldScaleOf(scene), seaRivers ? (w, h) => riverCover(scene.paths, scene.size, w, h) : undefined, stampLookOf(scene) === 'painted', atlasToneOf(scene));

        return encodeMaskPng(world.rgba, world.w, world.h);
    }

    const pixels = animMaskPixels(scene, set);

    return pixels ? encodeMaskPng(pixels.rgba, pixels.w, pixels.h) : null;
}
