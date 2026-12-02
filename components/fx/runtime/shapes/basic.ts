import { type FxPoint, rand } from '../geometry';

export function starPath(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    outer: number,
    inner: number,
    points = 5,
    rot = -Math.PI / 2
) {
    g.beginPath();

    for (let i = 0; i < points * 2; i++) {
        const a = rot + (i * Math.PI) / points;

        const rad = i % 2 ? inner : outer;

        g.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }

    g.closePath();
}

/** A four-point twinkle, drawn additively. */
export function twinkle(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    color: string,
    alpha: number
) {
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = Math.max(0, alpha);
    g.fillStyle = color;
    starPath(g, x, y, size, size * 0.22, 4, 0);
    g.fill();
}

export function heartPath(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number
) {
    const h = w * 0.9;

    g.beginPath();
    g.moveTo(x, y + h * 0.35);
    g.bezierCurveTo(
        x - w * 0.6,
        y - h * 0.1,
        x - w * 0.35,
        y - h * 0.6,
        x,
        y - h * 0.25
    );
    g.bezierCurveTo(
        x + w * 0.35,
        y - h * 0.6,
        x + w * 0.6,
        y - h * 0.1,
        x,
        y + h * 0.35
    );
    g.closePath();
}

export function dropPath(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    rad: number,
    stretch: number
) {
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI);
    g.quadraticCurveTo(x - rad, y - rad * stretch * 0.6, x, y - rad * stretch);
    g.quadraticCurveTo(x + rad, y - rad * stretch * 0.6, x + rad, y);
    g.closePath();
}

export function polyPath(g: CanvasRenderingContext2D, pts: FxPoint[]) {
    g.beginPath();

    for (const p of pts) g.lineTo(p.x, p.y);

    g.closePath();
}

/** An irregular polygon around the origin: `n` corners, angles jittered by ±`jitter`, radii in [minScale, 1] × size. */
export function jaggedShape(
    n: number,
    size: number,
    jitter: number,
    minScale: number
): FxPoint[] {
    return Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 + rand(-jitter, jitter);

        const d = size * rand(minScale, 1);

        return { x: Math.cos(a) * d, y: Math.sin(a) * d };
    });
}

/** Strokes the first `upTo` share of the polyline (at least one segment). */
export function polyline(
    g: CanvasRenderingContext2D,
    pts: FxPoint[],
    upTo = 1
) {
    const n = Math.max(1, Math.floor(upTo * (pts.length - 1)));

    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);

    for (let i = 1; i <= n; i++) g.lineTo(pts[i].x, pts[i].y);

    g.stroke();
}

/** A small puffy cloud centred on (x, y), `w` px wide: overlapping puffs filled as one shape. */
export function cloudPath(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number
) {
    const puffs: [number, number, number][] = [
        [-0.32, 0.08, 0.2],
        [-0.12, -0.1, 0.26],
        [0.14, -0.14, 0.24],
        [0.34, 0.04, 0.19],
        [0.02, 0.1, 0.26],
    ];

    g.beginPath();

    for (const [px, py, pr] of puffs) {
        g.moveTo(x + px * w + pr * w, y + py * w);
        g.arc(x + px * w, y + py * w, pr * w, 0, Math.PI * 2);
    }
}

/** A «+» centred on (x, y), `size` px across. */
/** A `size` wide plus whose bars are `bar` × size thick; `round` softens their ends. */
export function plusSign(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    fill: string,
    { bar = 0.36, round = false } = {}
) {
    const h = size / 2;

    const w = h * bar;

    g.fillStyle = fill;

    if (!round) {
        g.fillRect(x - w, y - h, w * 2, h * 2);
        g.fillRect(x - h, y - w, h * 2, w * 2);

        return;
    }

    g.beginPath();
    g.roundRect(x - h, y - w, h * 2, w * 2, w);
    g.roundRect(x - w, y - h, w * 2, h * 2, w);
    g.fill();
}

export function hexPath(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number
) {
    g.beginPath();

    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;

        g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }

    g.closePath();
}

/** Fills and strokes a crescent moon of radius `R` centred on (x, y), its hollow towards the upper right. */
export function crescent(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    R: number
) {
    g.save();
    g.beginPath();
    g.rect(x - R * 2, y - R * 2, R * 4, R * 4);
    g.arc(x + R * 0.5, y - R * 0.2, R * 0.82, 0, Math.PI * 2);
    g.clip('evenodd');
    g.beginPath();
    g.arc(x, y, R, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.restore();
}
