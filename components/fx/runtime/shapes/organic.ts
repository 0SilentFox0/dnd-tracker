import type { FxPoint } from '../geometry';
import { polyPath } from './basic';

/** A leaf along the x axis from `x0` to `x1`, `bulge` px wide on each side at its middle. */
export function leafPath(
    g: CanvasRenderingContext2D,
    x0: number,
    x1: number,
    bulge: number
) {
    const mid = (x0 + x1) / 2;

    g.beginPath();
    g.moveTo(x0, 0);
    g.quadraticCurveTo(mid, -bulge, x1, 0);
    g.quadraticCurveTo(mid, bulge, x0, 0);
}

/** A curved thorn standing on the origin, its tip `len` px up and bent `bend` px sideways. */
export function thornPath(
    g: CanvasRenderingContext2D,
    len: number,
    width: number,
    bend: number
) {
    g.beginPath();
    g.moveTo(-width, 0);
    g.quadraticCurveTo(-width * 0.25, -len * 0.55, bend, -len);
    g.quadraticCurveTo(width * 0.55, -len * 0.45, width, 0);
    g.closePath();
}

/** A filled, outlined leaf at `at`, rotated by `angle`: `size` long, `belly` × size wide. */
export function drawLeaf(
    g: CanvasRenderingContext2D,
    at: FxPoint,
    angle: number,
    size: number,
    style: { belly: number; fill: string; stroke: string; lineWidth: number }
) {
    g.save();
    g.translate(at.x, at.y);
    g.rotate(angle);
    leafPath(g, 0, size, size * style.belly);
    g.fillStyle = style.fill;
    g.fill();
    g.strokeStyle = style.stroke;
    g.lineWidth = style.lineWidth;
    g.stroke();
    g.restore();
}

/** A feather along the x axis from its quill at the origin to its tip at `len`. */
export function feather(
    g: CanvasRenderingContext2D,
    len: number,
    fill: string,
    shaft: string
) {
    const w = len * 0.2;

    g.beginPath();
    g.moveTo(len * 0.12, 0);
    g.bezierCurveTo(len * 0.3, -w * 1.2, len * 0.85, -w, len, 0);
    g.bezierCurveTo(len * 0.8, w * 0.7, len * 0.3, w * 1.1, len * 0.12, 0);
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = shaft;
    g.lineWidth = Math.max(0.6, len * 0.05);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(len * 0.95, 0);
    g.stroke();
}

/** A granite plate: grey body lit from the top-left, a pale chipped edge and one marble vein. */
export function stonePlate(
    g: CanvasRenderingContext2D,
    pts: FxPoint[],
    size: number
) {
    const grad = g.createLinearGradient(-size, -size, size, size);

    grad.addColorStop(0, '#b4aea4');
    grad.addColorStop(0.5, '#7c7770');
    grad.addColorStop(1, '#4a4640');
    polyPath(g, pts);
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = '#2a2622';
    g.lineWidth = Math.max(0.8, size * 0.12);
    g.stroke();
    g.strokeStyle = 'rgba(236,230,218,0.55)';
    g.lineWidth = Math.max(0.6, size * 0.08);
    g.beginPath();
    g.moveTo(pts[0].x * 0.7, pts[0].y * 0.7);
    g.quadraticCurveTo(
        0,
        size * 0.15,
        pts[Math.floor(pts.length / 2)].x * 0.6,
        pts[Math.floor(pts.length / 2)].y * 0.6
    );
    g.stroke();
}
