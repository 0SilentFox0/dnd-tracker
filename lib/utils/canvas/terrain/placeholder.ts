import { encodeOpaqueImage } from '@/lib/utils/canvas/encode-opaque';
import { defaultCreateCanvas } from '@/lib/utils/canvas/map-art/bake';

const PLACEHOLDER_LONG_EDGE = 32;

const SEA_COLOR = '#3d7fa8';

/** Tiny flat image that stands in for a new map until its first bake replaces it. */
export async function placeholderMapBlob(width: number, height: number): Promise<Blob> {
    const k = PLACEHOLDER_LONG_EDGE / Math.max(width, height, 1);

    const w = Math.max(1, Math.round(width * k));

    const h = Math.max(1, Math.round(height * k));

    const canvas = defaultCreateCanvas(w, h);

    canvas.ctx.fillStyle = SEA_COLOR;
    canvas.ctx.fillRect(0, 0, w, h);

    return encodeOpaqueImage(canvas, 0.8);
}
