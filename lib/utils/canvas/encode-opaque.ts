import type { BakeCanvas } from '@/lib/utils/canvas/map-art/bake';

// Safari silently returns PNG for 'image/webp'; opaque images fall back to JPEG instead.
export async function encodeOpaqueImage(canvas: Pick<BakeCanvas, 'toBlob'>, quality: number): Promise<Blob> {
    const webp = await canvas.toBlob('image/webp', quality);

    if (webp.type === 'image/webp') return webp;

    return canvas.toBlob('image/jpeg', quality);
}
