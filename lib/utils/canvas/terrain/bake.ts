import { getMaterial } from '@/lib/constants/terrain';
import { MAX_WORLD_MAP_BYTES, WORLD_MAP_UPLOAD_QUALITY } from '@/lib/constants/world';
import { BAKE } from '@/lib/utils/battle/map-art/bake-size';
import { encodeOpaqueImage } from '@/lib/utils/canvas/encode-opaque';
import { defaultCreateCanvas } from '@/lib/utils/canvas/map-art/bake';
import { encodeMaskPng } from '@/lib/utils/canvas/terrain/png';
import type { TerrainRenderer } from '@/lib/utils/canvas/terrain/renderer';
import { type BakeStep,bakeSteps } from '@/lib/utils/terrain/bake-size';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { materialSlot } from '@/lib/utils/terrain/scene';
import type { TerrainScene } from '@/types/terrain';

export const ANIM_MASK_MAX_PX = 512;

export class TerrainBakeTooLarge extends Error {
    constructor() {
        super('terrain bake exceeds the size limit at every step');
        this.name = 'TerrainBakeTooLarge';
    }
}

export interface BakeInput {
    renderer: TerrainRenderer;
    scene: TerrainScene;
    masks: MaskSet;
    steps?: BakeStep[];
}

export interface BakeOutput {
    blob: Blob;
    w: number;
    h: number;
    step: number;
}

function encodeWebp(image: ImageData, quality: number): Promise<Blob> {
    const canvas = defaultCreateCanvas(image.width, image.height);

    canvas.ctx.putImageData(image, 0, 0);

    return encodeOpaqueImage(canvas, quality);
}

// Textures and stamps must already be loaded in the renderer; scene and masks are refreshed here.
export async function bakeTerrainImage(input: BakeInput): Promise<BakeOutput> {
    const { renderer, scene, masks } = input;

    const steps = input.steps ?? bakeSteps(scene.mode, scene.size, scene.battle);

    const battle = scene.mode === 'battle';

    const maxBytes = battle ? BAKE.maxBytes : MAX_WORLD_MAP_BYTES;

    const quality = battle ? BAKE.quality : WORLD_MAP_UPLOAD_QUALITY;

    renderer.setScene(scene, new Map());
    renderer.uploadMasks(masks);

    for (let i = 0; i < steps.length; i++) {
        const { w, h } = steps[i];

        const blob = await encodeWebp(renderer.readPixels(w, h), quality);

        if (blob.size <= maxBytes) return { blob, w, h, step: i };
    }

    throw new TerrainBakeTooLarge();
}

export async function bakeAnimMask(scene: TerrainScene, set: MaskSet): Promise<Blob | null> {
    const slots = scene.materials.flatMap((id, index) =>
        getMaterial(id).anim ? [materialSlot(index)] : [],
    );

    const usable = slots.filter((s) => set.data[s.mask]);

    const baseAnimated = !!getMaterial(scene.base).anim;

    if (usable.length === 0 && !baseAnimated) return null;

    const covering = baseAnimated
        ? scene.materials.map((_, i) => materialSlot(i)).filter((s) => set.data[s.mask])
        : [];

    const scale = Math.min(1, ANIM_MASK_MAX_PX / Math.max(set.w, set.h));

    const w = Math.max(1, Math.round(set.w * scale));

    const h = Math.max(1, Math.round(set.h * scale));

    const out = new Uint8ClampedArray(w * h * 4);

    for (let y = 0; y < h; y++) {
        const sy = Math.min(set.h - 1, Math.floor(y / scale));

        for (let x = 0; x < w; x++) {
            const sx = Math.min(set.w - 1, Math.floor(x / scale));

            let value = 0;

            for (const slot of usable) {
                value = Math.max(value, set.data[slot.mask][(sy * set.w + sx) * 4 + slot.channel]);
            }

            if (baseAnimated) {
                let covered = 0;

                for (const slot of covering) {
                    covered = Math.max(covered, set.data[slot.mask][(sy * set.w + sx) * 4 + slot.channel]);
                }

                value = Math.max(value, 255 - covered);
            }

            const o = (y * w + x) * 4;

            out[o] = out[o + 1] = out[o + 2] = value;
            out[o + 3] = 255;
        }
    }

    return encodeMaskPng(out, w, h);
}
