let paints = 0;

/** A canvas repaint is invisible from outside: whoever copies the canvas reads this mark */
export function markPainted(canvas?: HTMLCanvasElement | OffscreenCanvas) {
    if (canvas && 'dataset' in canvas) canvas.dataset.paint = String(++paints);
}

/** The 2d context of a canvas about to be painted anew, the repaint marked */
export function contextToPaint(canvas: HTMLCanvasElement | null) {
    markPainted(canvas ?? undefined);

    return canvas?.getContext('2d');
}
