import { toMediaUrl } from '@/lib/utils/common/image-url';

export interface ImageDimensions {
    width: number;
    height: number;
}

/** The single `createImageBitmap` entry point; the caller closes the bitmap. */
export function decodeBitmap(source: Blob): Promise<ImageBitmap> {
    return createImageBitmap(source);
}

export async function imageSizeOf(source: Blob): Promise<ImageDimensions> {
    const bitmap = await decodeBitmap(source);

    const { width, height } = bitmap;

    bitmap.close();

    return { width, height };
}

async function fetchBitmap(src: string): Promise<ImageBitmap> {
    // the page may have started the worker from a blob, which relative addresses cannot be read against
    const answer = await fetch(new URL(toMediaUrl(src), self.location.origin));

    if (!answer.ok) throw new Error(src);

    return decodeBitmap(await answer.blob());
}

/** A picture for a canvas; in a worker, which has no image elements, a bitmap. */
export function loadImage(src: string): Promise<HTMLImageElement>;

export function loadImage(src: string): Promise<HTMLImageElement | ImageBitmap> {
    if (typeof Image === 'undefined') return fetchBitmap(src);

    return new Promise((resolve, reject) => {
        const image = new Image();

        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error(src));
        image.src = toMediaUrl(src);
    });
}
