import { type FxPoint, rand } from '../geometry';
import { jaggedShape, polyPath } from './basic';

const TAPER_BANDS = 6;

/**
 * Segment i is `width × (1 − i/span × taper)` wide, never under `min`: thick at the root, thin at the tip.
 * Widths step in `bands` runs (one stroke each) instead of one stroke per segment.
 */
export function taperedStroke(
    g: CanvasRenderingContext2D,
    pts: FxPoint[],
    color: string,
    width: number,
    taper: number,
    min: number,
    span = pts.length,
    bands = TAPER_BANDS
) {
    const n = pts.length - 1;

    const per = Math.max(1, Math.ceil(n / bands));

    g.strokeStyle = color;

    for (let from = 0; from < n; from += per) {
        const to = Math.min(n, from + per);

        g.lineWidth = Math.max(
            min,
            width * (1 - ((from + 1 + to) / 2 / span) * taper)
        );
        g.beginPath();
        g.moveTo(pts[from].x, pts[from].y);

        for (let i = from + 1; i <= to; i++) g.lineTo(pts[i].x, pts[i].y);

        g.stroke();
    }
}

/** An iron cuff seen from the front, `r` px across its long axis, tilted by `angle`. */
export function shackle(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    angle: number
) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.lineCap = 'round';
    g.strokeStyle = '#141018';
    g.lineWidth = r * 0.5;
    g.beginPath();
    g.ellipse(0, 0, r, r * 0.42, 0, 0, Math.PI * 2);
    g.stroke();

    const steel = g.createLinearGradient(0, -r * 0.6, 0, r * 0.6);

    steel.addColorStop(0, '#c4c0cc');
    steel.addColorStop(0.45, '#6c6876');
    steel.addColorStop(1, '#2c2834');
    g.strokeStyle = steel;
    g.lineWidth = r * 0.3;
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = Math.max(0.8, r * 0.07);
    g.beginPath();
    g.ellipse(0, 0, r, r * 0.42, 0, Math.PI * 1.1, Math.PI * 1.55);
    g.stroke();
    g.fillStyle = '#2c2834';
    g.strokeStyle = '#8a8696';
    g.lineWidth = Math.max(0.6, r * 0.06);
    g.beginPath();
    g.rect(-r * 0.2, r * 0.22, r * 0.4, r * 0.38);
    g.fill();
    g.stroke();
    g.restore();
}

/** One chain link at (x, y) along `angle`: `flat` links face the viewer, the others are seen edge on. */
export function chainLink(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    flat: boolean,
    scale = 1,
    light = '#6e6480'
) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.beginPath();
    g.ellipse(0, 0, 7 * scale, (flat ? 3.6 : 1.4) * scale, 0, 0, Math.PI * 2);
    g.strokeStyle = '#1c1822';
    g.lineWidth = 3.4 * scale;
    g.stroke();
    g.strokeStyle = light;
    g.lineWidth = 1.3 * scale;
    g.stroke();
    g.restore();
}

const RUST = ['#5a2a10', '#8a3e14', '#a8521c', '#3a1a0a', '#c0682a'];

export interface RustPatch {
    scabs: { x: number; y: number; pts: FxPoint[]; color: string }[];
    pits: FxPoint[];
}

/** A corroded patch about `r` px across: mottled jagged scabs of rust with black pits, drawn by `drawRustPatch`. */
export function rustPatch(r: number): RustPatch {
    return {
        scabs: Array.from({ length: 7 }, (_, n) => ({
            x: rand(-r, r) * 0.55,
            y: rand(-r, r) * 0.45,
            pts: jaggedShape(7, r * rand(0.35, 0.6), 0.4, 0.45),
            color: RUST[n % RUST.length],
        })),
        pits: Array.from({ length: 6 }, () => ({
            x: rand(-r, r) * 0.6,
            y: rand(-r, r) * 0.45,
        })),
    };
}

export function drawRustPatch(
    g: CanvasRenderingContext2D,
    patch: RustPatch,
    pit = 1.3
) {
    for (const sc of patch.scabs) {
        g.save();
        g.translate(sc.x, sc.y);
        polyPath(g, sc.pts);
        g.fillStyle = sc.color;
        g.fill();
        g.restore();
    }

    g.fillStyle = '#0c0604';

    for (const p of patch.pits) {
        g.beginPath();
        g.arc(p.x, p.y, pit, 0, Math.PI * 2);
        g.fill();
    }
}
