import { FLOOR_MATERIALS, type FloorMaterial } from '@/lib/constants/map-art/materials';
import { type AnimKind } from '@/lib/constants/terrain';
import type { AnimatedFloorGroup } from '@/lib/utils/canvas/map-art/animated-cells';
import type { ArtAssets } from '@/lib/utils/canvas/map-art/assets';
import { alphaMask } from '@/lib/utils/canvas/terrain/alpha-mask';
import { decodeBitmap, loadImage } from '@/lib/utils/common/image-decode';
import { toMediaUrl } from '@/lib/utils/common/image-url';

/** Channel of the baked anim PNG per kind, and the floor tile whose texture and speed the kind borrows. */
export const ANIM_KIND_LAYERS: Readonly<Record<AnimKind, { channel: 1 | 2; floorKey: string }>> = {
    water: { channel: 1, floorKey: 'water-shallow-1' },
    lava: { channel: 2, floorKey: 'lava-1' },
};

const floorByKey = (key: string): FloorMaterial | undefined => FLOOR_MATERIALS.find((f) => f.key === key);

export const maskKeyOf = (url: string, kind: AnimKind): string => `${url}#${kind}`;

export interface TerrainAnim {
    groups: AnimatedFloorGroup[];
    assets: ArtAssets;
}

/** Fetches the public anim PNG and builds one floor group per kind found in it; null when nothing animates. */
export async function loadTerrainAnim(url: string): Promise<TerrainAnim | null> {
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

    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);

    const store = new Map<string, CanvasImageSource>();

    const groups: AnimatedFloorGroup[] = [];

    for (const [kind, { channel, floorKey }] of Object.entries(ANIM_KIND_LAYERS) as [
        AnimKind,
        (typeof ANIM_KIND_LAYERS)[AnimKind],
    ][]) {
        const material = floorByKey(floorKey);

        const mask = alphaMask({ rgba: data, w: canvas.width, h: canvas.height }, channel);

        if (!mask || !material) continue;

        const maskUrl = maskKeyOf(url, kind);

        store.set(maskUrl, mask);

        for (const asset of [material.texture, material.animation?.emission])
            if (asset && !store.has(asset)) store.set(asset, await loadImage(asset));

        groups.push({ code: material.code, material, cells: [], maskUrl });
    }

    return groups.length ? { groups, assets: { get: (key) => store.get(key) } } : null;
}
