import { createCanvas } from '@/lib/utils/canvas/create-canvas';
import { gaussBlur } from '@/lib/utils/terrain/world/blur';

export interface ShadowCache {
    get(w: number, h: number): [HTMLCanvasElement, HTMLCanvasElement];
    dispose(): void;
}

export function createShadowCache(createCanvas: (w: number, h: number) => HTMLCanvasElement): ShadowCache {
    let pair: [HTMLCanvasElement, HTMLCanvasElement] | null = null;

    const dispose = () => {
        if (pair) for (const cv of pair) cv.width = 0;

        pair = null;
    };

    return {
        get(w, h) {
            if (pair && pair[0].width === w && pair[0].height === h) {
                for (const cv of pair) {
                    const c = cv.getContext('2d')!;

                    c.setTransform(1, 0, 0, 1, 0, 0);
                    c.clearRect(0, 0, w, h);
                }

                return pair;
            }

            dispose();
            pair = [createCanvas(w, h), createCanvas(w, h)];

            return pair;
        },
        dispose,
    };
}

export function shadowCanvases(p: { createCanvas(w: number, h: number): HTMLCanvasElement; shadows?: (w: number, h: number) => [HTMLCanvasElement, HTMLCanvasElement] }, w: number, h: number): [HTMLCanvasElement, HTMLCanvasElement] {
    return p.shadows ? p.shadows(w, h) : [p.createCanvas(w, h), p.createCanvas(w, h)];
}

/** Blur of the shadows in su. */
export const SHADOW_SIGMA = { contact: 2.6, cast: 1.8 } as const;

/** Canvas px the widest shadow blur reaches. */
export const shadowMargin = (scale: number): number => Math.ceil(3 * SHADOW_SIGMA.contact * scale) + 2;

export function canvasFilterSupported(ctx: CanvasRenderingContext2D): boolean {
    return typeof (ctx as { filter?: unknown }).filter === 'string';
}

// shadow layers are single-colour, so on engines without ctx.filter only the alpha channel is blurred
// `margin`: how many px the source is wider than `dst` on each side
export function blurInto(dst: CanvasRenderingContext2D, src: HTMLCanvasElement, sigmaPx: number, alpha: number, margin = 0): void {
    dst.save();
    dst.setTransform(1, 0, 0, 1, 0, 0);
    dst.globalAlpha = alpha;

    if (canvasFilterSupported(dst)) {
        dst.filter = `blur(${sigmaPx}px)`;
        dst.drawImage(src, -margin, -margin);
        dst.restore();

        return;
    }

    const w = src.width;

    const h = src.height;

    const img = src.getContext('2d')!.getImageData(0, 0, w, h);

    const a = new Float32Array(w * h);

    let rgb: [number, number, number] | null = null;

    for (let i = 0; i < a.length; i++) {
        const v = img.data[i * 4 + 3];

        a[i] = v / 255;

        if (!rgb && v > 0) rgb = [img.data[i * 4], img.data[i * 4 + 1], img.data[i * 4 + 2]];
    }

    const b = gaussBlur(a, w, h, sigmaPx);

    for (let i = 0; i < b.length; i++) {
        img.data[i * 4] = rgb?.[0] ?? 0;
        img.data[i * 4 + 1] = rgb?.[1] ?? 0;
        img.data[i * 4 + 2] = rgb?.[2] ?? 0;
        img.data[i * 4 + 3] = Math.round(b[i] * 255);
    }

    const tmp = createCanvas(w, h);

    tmp.getContext('2d')!.putImageData(img, 0, 0);
    dst.drawImage(tmp, -margin, -margin);
    dst.restore();
}

// W3C filter-effects saturate() then brightness(), applied in place
export function colorAdjust(data: Uint8ClampedArray, saturate: number, brightness = 1): void {
    const s = saturate;

    const m = [
        0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s,
        0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s,
        0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s,
    ];

    for (let i = 0; i < data.length; i += 4) {
        const r = data[i];

        const g = data[i + 1];

        const b = data[i + 2];

        data[i] = (m[0] * r + m[1] * g + m[2] * b) * brightness;
        data[i + 1] = (m[3] * r + m[4] * g + m[5] * b) * brightness;
        data[i + 2] = (m[6] * r + m[7] * g + m[8] * b) * brightness;
    }
}
