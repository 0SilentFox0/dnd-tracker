import { clamp01 } from '@/components/fx/runtime/easing';
import { type FxPoint } from '@/components/fx/runtime/geometry';
import { glow, spritePx } from '@/components/fx/runtime/texture';

// The stag's silhouette facing −x, in units of its height, the ground under its body at the origin.
const BODY: [number, number][] = [
    [-0.62, -0.84],
    [-0.5, -0.97],
    [-0.45, -1.07],
    [-0.4, -0.98],
    [-0.35, -0.94],
    [-0.24, -0.72],
    [-0.12, -0.66],
    [0.2, -0.65],
    [0.36, -0.61],
    [0.43, -0.63],
    [0.4, -0.55],
    [0.38, -0.42],
    [0.33, -0.2],
    [0.36, -0.1],
    [0.33, 0],
    [0.29, 0],
    [0.28, -0.17],
    [0.26, -0.36],
    [0.1, -0.36],
    [-0.14, -0.37],
    [-0.17, -0.28],
    [-0.18, 0],
    [-0.22, 0],
    [-0.23, -0.3],
    [-0.28, -0.46],
    [-0.36, -0.62],
    [-0.46, -0.79],
    [-0.56, -0.8],
];

const PIVOT = { x: -0.22, y: -0.62 };

// The neck and head turn down about the withers; the farther from them, the more.
function bowed(x: number, y: number, bow: number): FxPoint {
    const k = clamp01((PIVOT.x - x) / 0.15) * bow;

    if (k <= 0) return { x, y };

    const dx = x - PIVOT.x;

    const dy = y - PIVOT.y;

    return {
        x: PIVOT.x + dx * Math.cos(-k) - dy * Math.sin(-k),
        y: PIVOT.y + dx * Math.sin(-k) + dy * Math.cos(-k),
    };
}

// One antler from (x, y): a beam with tines; tips are collected for the fireflies.
function antler(
    x: number,
    y: number,
    angle: number,
    len: number,
    depth: number,
    out: { lines: [FxPoint, FxPoint][]; tips: FxPoint[] }
) {
    const end = { x: x + Math.cos(angle) * len, y: y + Math.sin(angle) * len };

    out.lines.push([{ x, y }, end]);

    if (depth === 0) {
        out.tips.push(end);

        return;
    }

    antler(end.x, end.y, angle + 0.35, len * 0.72, depth - 1, out);
    antler(
        (x + end.x) / 2,
        (y + end.y) / 2,
        angle - 0.6,
        len * 0.5,
        depth - 1,
        out
    );
}

const ANTLERS = (() => {
    const out = { lines: [] as [FxPoint, FxPoint][], tips: [] as FxPoint[] };

    antler(-0.47, -1.0, -1.35, 0.26, 2, out);
    antler(-0.43, -0.99, -1.85, 0.24, 2, out);

    return out;
})();

// Draws the spirit stag at the current transform (`s` px tall) and returns its muzzle and antler tips in the same units.
export function stag(
    g: CanvasRenderingContext2D,
    s: number,
    bow: number,
    alpha: number
) {
    const at = (p: FxPoint) => {
        const b = bowed(p.x, p.y, bow);

        return { x: b.x * s, y: b.y * s };
    };

    const fill = g.createLinearGradient(0, -s, 0, 0);

    fill.addColorStop(0, `rgba(210,255,225,${0.7 * alpha})`);
    fill.addColorStop(1, `rgba(110,220,150,${0.3 * alpha})`);
    g.globalCompositeOperation = 'lighter';
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.fillStyle = fill;
    g.beginPath();

    for (const [x, y] of BODY) {
        const p = at({ x, y });

        g.lineTo(p.x, p.y);
    }

    g.closePath();
    g.fill();
    g.strokeStyle = `rgba(230,255,238,${0.9 * alpha})`;
    g.lineWidth = 1.4;
    g.stroke();
    g.lineWidth = Math.max(1.3, s * 0.025);
    g.beginPath();

    for (const [a, b] of ANTLERS.lines) {
        const pa = at(a);

        const pb = at(b);

        g.moveTo(pa.x, pa.y);
        g.lineTo(pb.x, pb.y);
    }

    g.stroke();

    const eye = at({ x: -0.5, y: -0.92 });

    spritePx(g, glow('#ffffff'), eye.x, eye.y, s * 0.06, undefined, alpha);

    return { muzzle: at({ x: -0.62, y: -0.84 }), tips: ANTLERS.tips.map(at) };
}
