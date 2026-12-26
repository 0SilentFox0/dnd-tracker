import { FLOOR_MATERIALS, type FloorMaterial } from '@/lib/constants/map-art/materials';
import { getMaterial } from '@/lib/constants/terrain';
import { CELL_PX } from '@/lib/constants/terrain/battle-size';
import type { AnimatedFloorGroup, FloorPaint } from '@/lib/utils/canvas/map-art/animated-cells';
import type { ArtAssets } from '@/lib/utils/canvas/map-art/assets';
import { alphaCanvas, channelAlpha } from '@/lib/utils/canvas/terrain/anim/alpha-mask';
import { isMovingMask, type MaskPicture, movingChannels, type MovingMaterial } from '@/lib/utils/canvas/terrain/anim/moving-mask';
import { LAYER_TILE_PX } from '@/lib/utils/canvas/terrain/shaders';
import { lookUniform } from '@/lib/utils/canvas/terrain/uniforms';
import { decodeBitmap, loadImage } from '@/lib/utils/common/browser/image-decode';
import { toMediaUrl } from '@/lib/utils/common/image-url';

/** Masks saved before the waters got channels of their own: G = every water, B = lava, each moves as this floor tile. */
const OLD_LAYERS: readonly { id: MovingMaterial; channel: number; floorKey: string }[] = [
    { id: 'water', channel: 1, floorKey: 'water-shallow-1' },
    { id: 'lava', channel: 2, floorKey: 'lava-1' },
];

/** The painter makes these waters so even that without small waves nobody would see them move. */
const RIPPLED: readonly MovingMaterial[] = ['water', 'deep-water'];

export interface AnimLayer {
    id: MovingMaterial;
    /** White pixels, see `channelAlpha`. */
    alpha: Uint8ClampedArray;
    w: number;
    h: number;
    material: FloorMaterial;
    paint?: FloorPaint;
}

/** A material moves as it is painted. */
function lookOf(id: MovingMaterial): Pick<AnimLayer, 'material' | 'paint'> {
    const { textureKey, palette, wash } = lookUniform(id, 'color', 0);

    return {
        material: { code: 0, key: id, texture: textureKey, animation: getMaterial(id).anim },
        paint: { color: [palette[0], palette[1], palette[2]], wash, repeat: CELL_PX / LAYER_TILE_PX, ripple: RIPPLED.includes(id) ? 1 : 0 },
    };
}

/** Everything that moves in the mask of a baked battle map. */
export function animLayersOf(picture: MaskPicture): AnimLayer[] {
    const parts = isMovingMask(picture)
        ? movingChannels(picture).map((part) => ({ ...part, look: lookOf(part.id) }))
        : OLD_LAYERS.flatMap(({ id, channel, floorKey }) => {
              const material = FLOOR_MATERIALS.find((floor) => floor.key === floorKey);

              return material ? [{ id, section: picture, channel, look: { material } }] : [];
          });

    return parts.flatMap(({ id, section, channel, look }) => {
        const alpha = channelAlpha(section.rgba, channel);

        return alpha ? [{ id, alpha, w: section.w, h: section.h, ...look }] : [];
    });
}

export interface TerrainAnim {
    groups: AnimatedFloorGroup[];
    assets: ArtAssets;
}

async function readPicture(url: string): Promise<MaskPicture | null> {
    const response = await fetch(toMediaUrl(url));

    if (!response.ok) return null;

    const bitmap = await decodeBitmap(await response.blob());

    const canvas = document.createElement('canvas');

    canvas.width = bitmap.width;
    canvas.height = bitmap.height;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    if (!ctx) return null;

    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();

    const { data, width: w, height: h } = ctx.getImageData(0, 0, canvas.width, canvas.height);

    return { rgba: data, w, h };
}

/** Fetches the public anim PNG and builds one floor group per material found in it; null when nothing animates. */
export async function loadTerrainAnim(url: string): Promise<TerrainAnim | null> {
    const picture = await readPicture(url);

    if (!picture) return null;

    const store = new Map<string, CanvasImageSource>();

    const groups: AnimatedFloorGroup[] = [];

    for (const { id, alpha, w, h, material, paint } of animLayersOf(picture)) {
        const mask = alphaCanvas(alpha, w, h);

        if (!mask) continue;

        const maskUrl = `${url}#${id}`;

        store.set(maskUrl, mask);

        for (const asset of [material.texture, material.animation?.emission])
            if (asset && !store.has(asset)) store.set(asset, await loadImage(asset));

        groups.push({ code: material.code, material, cells: [], maskUrl, paint });
    }

    return groups.length ? { groups, assets: { get: (key) => store.get(key) } } : null;
}
