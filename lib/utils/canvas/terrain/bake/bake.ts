import { MAX_WORLD_MAP_BYTES, WORLD_MAP_UPLOAD_QUALITY } from '@/lib/constants/campaign/world';
import { ANIM_MASK_MAX_PX, atlasToneOf, stampLookOf, worldScaleOf } from '@/lib/constants/terrain/world-channels';
import { BAKE } from '@/lib/utils/battle/map-art/bake-size';
import { encodeOpaqueImage } from '@/lib/utils/canvas/encode-opaque';
import { defaultCreateCanvas } from '@/lib/utils/canvas/map-art/bake';
import { type MaskPicture, MOVING_MATERIALS, packMovingMask } from '@/lib/utils/canvas/terrain/anim/moving-mask';
import { encodeMaskPng } from '@/lib/utils/canvas/terrain/bake/png';
import type { TerrainRenderer } from '@/lib/utils/canvas/terrain/renderer';
import { groundWaterExtra } from '@/lib/utils/canvas/terrain/settlement/ground-masks';
import { settlementAnimMaskPixels } from '@/lib/utils/canvas/terrain/settlement/water/anim-mask';
import { waterField } from '@/lib/utils/canvas/terrain/settlement/water/tex';
import { loadLabelFonts } from '@/lib/utils/canvas/terrain/world/labels';
import { riverCover } from '@/lib/utils/canvas/terrain/world/river-cover';
import { type BakeStep,bakeSteps } from '@/lib/utils/terrain/bake-size';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import { worldAnimMaskPixels } from '@/lib/utils/terrain/world/anim-mask';
import type { TerrainScene } from '@/types/maps/terrain';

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

/** What moves on a battle map, read from the picture itself: whatever is painted or stands above the water covers it here too. */
function battleMask({ base, materials, size }: TerrainScene, renderer: TerrainRenderer): MaskPicture | null {
    const k = Math.min(1, ANIM_MASK_MAX_PX / Math.max(size.w, size.h));

    const w = Math.max(1, Math.round(size.w * k));

    const h = Math.max(1, Math.round(size.h * k));

    const present = MOVING_MATERIALS.filter((id) => id === base || materials.includes(id));

    const covers = present.map((id) => {
        const { data } = renderer.readPixels(w, h, { body: id });

        return [id, Uint8Array.from({ length: w * h }, (_, i) => data[i * 4 + 3])] as const;
    });

    return packMovingMask(new Map(covers), w, h);
}

/**
 * The mask of what moves on the map; null when nothing does. `renderer` has just drawn the picture of the same scene;
 * without it the water of a settlement is computed anew and a battle map has no mask.
 */
export async function bakeAnimMask(scene: TerrainScene, set: MaskSet, renderer?: TerrainRenderer): Promise<Blob | null> {
    if (scene.mode === 'battle') {
        const moving = renderer ? battleMask(scene, renderer) : null;

        return moving && encodeMaskPng(moving.rgba, moving.w, moving.h);
    }

    if (scene.mode === 'location') {
        if (!scene.settlement) return null;

        const baked = renderer?.settlementBake();

        const water = baked ? baked.water : waterField(scene.settlement, groundWaterExtra(scene, set) ?? undefined);

        const pixels = settlementAnimMaskPixels(scene.settlement, scene.style, water, baked?.topAlpha);

        return pixels ? encodeMaskPng(pixels.rgba, pixels.w, pixels.h) : null;
    }

    const seaRivers = scene.style === 'color' && stampLookOf(scene) === 'painted';

    const world = worldAnimMaskPixels(set, scene.style, worldScaleOf(scene), seaRivers ? (w, h) => riverCover(scene.paths, scene.size, w, h) : undefined, stampLookOf(scene) === 'painted', atlasToneOf(scene));

    return encodeMaskPng(world.rgba, world.w, world.h);
}
