/** A canvas outside the page; in a worker an `OffscreenCanvas`, which can do all that the painters ask of a canvas. */
export function createCanvas(w: number, h: number): HTMLCanvasElement;

export function createCanvas(w: number, h: number): HTMLCanvasElement | OffscreenCanvas {
    if (typeof document === 'undefined') return new OffscreenCanvas(w, h);

    const canvas = document.createElement('canvas');

    canvas.width = w;
    canvas.height = h;

    return canvas;
}
