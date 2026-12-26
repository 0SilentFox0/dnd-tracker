/** Alpha-only RGBA (white, alpha = channel) for one kind, or null when the kind never appears. */
export function channelAlpha(rgba: Uint8ClampedArray, channel: number): Uint8ClampedArray | null {
    const out = new Uint8ClampedArray(rgba.length);

    let any = false;

    for (let i = 0; i < rgba.length; i += 4) {
        const v = rgba[i + channel];

        if (v > 0) any = true;

        out[i] = out[i + 1] = out[i + 2] = 255;
        out[i + 3] = v;
    }

    return any ? out : null;
}

/** White pixels with an alpha of their own as a picture. */
export function alphaCanvas(alpha: Uint8ClampedArray, w: number, h: number): HTMLCanvasElement | null {
    const canvas = document.createElement('canvas');

    canvas.width = w;
    canvas.height = h;

    const ctx = canvas.getContext('2d');

    if (!ctx) return null;

    ctx.putImageData(new ImageData(new Uint8ClampedArray(alpha), w, h), 0, 0);

    return canvas;
}

/** One channel of a mask as the alpha of a white picture; null when the channel is empty. */
export function alphaMask({ rgba, w, h }: { rgba: Uint8ClampedArray; w: number; h: number }, channel: number): HTMLCanvasElement | null {
    const alpha = channelAlpha(rgba, channel);

    return alpha && alphaCanvas(alpha, w, h);
}
