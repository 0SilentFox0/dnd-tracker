import { decodeMaskPng } from './png';

import type { MaskSet } from '@/lib/utils/terrain/mask/layers';

export async function loadMaskSet(
    urls: string[],
    fetchBlob: (url: string) => Promise<Blob>,
): Promise<MaskSet | null> {
    if (!urls.length) return null;

    const layers = await Promise.all(urls.map(async (url) => decodeMaskPng(await fetchBlob(url))));

    const { w, h } = layers[0];

    if (layers.some((l) => l.w !== w || l.h !== h)) throw new Error('Mask size mismatch');

    return { w, h, data: layers.map((l) => l.data) };
}
