import { ANIM_MASK_MAX_PX } from '@/lib/constants/terrain/world-channels';

export interface TopAlpha {
    w: number;
    h: number;
    data: Uint8Array;
}

/** Alpha of the painted top layer, downsampled to the anim-mask size; null when the canvas cannot be read. */
export function captureTopAlpha(top: HTMLCanvasElement, createCanvas: (w: number, h: number) => HTMLCanvasElement): TopAlpha | null {
    try {
        const k = Math.min(1, ANIM_MASK_MAX_PX / Math.max(top.width, top.height));

        const w = Math.max(1, Math.round(top.width * k));

        const h = Math.max(1, Math.round(top.height * k));

        const small = createCanvas(w, h);

        const c = small.getContext('2d')!;

        c.drawImage(top, 0, 0, w, h);

        const px = c.getImageData(0, 0, w, h).data;

        const data = new Uint8Array(w * h);

        for (let i = 0; i < data.length; i++) data[i] = px[i * 4 + 3];

        small.width = 0;

        return { w, h, data };
    } catch {
        return null;
    }
}
