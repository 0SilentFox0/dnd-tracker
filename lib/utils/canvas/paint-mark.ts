let paints = 0;

/** A canvas repaint is invisible from outside: whoever copies the canvas reads this mark */
export function markPainted(canvas: HTMLCanvasElement | null) {
    if (canvas) canvas.dataset.paint = String(++paints);
}
