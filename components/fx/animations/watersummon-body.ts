import {
    clamp01,
    easeOutCubic,
    envelope,
} from '@/components/fx/runtime/easing';
import {
    figureHead,
    figurePath,
    glowingEyes,
} from '@/components/fx/runtime/figure';
import { type FxPoint } from '@/components/fx/runtime/geometry';
import { polyPath, twinkle } from '@/components/fx/runtime/shapes';
import { glow, spritePx } from '@/components/fx/runtime/texture';
import { ARCHETYPE_FX } from '@/lib/utils/battle/fx';

export const FREEZE_MS = ARCHETYPE_FX.watersummon.impactMs;

export const TOTAL_MS = 2600;

interface Shard {
    at: FxPoint;
    angle: number;
    len: number;
}

// Ice crystals crusting the head and shoulders, as fractions of the height.
const SHARDS: Shard[] = [
    { at: { x: -0.05, y: -0.95 }, angle: -1.9, len: 0.11 },
    { at: { x: 0.01, y: -0.97 }, angle: -1.6, len: 0.14 },
    { at: { x: 0.06, y: -0.95 }, angle: -1.25, len: 0.1 },
    { at: { x: -0.2, y: -0.76 }, angle: -2.3, len: 0.1 },
    { at: { x: -0.17, y: -0.78 }, angle: -1.9, len: 0.08 },
    { at: { x: 0.2, y: -0.76 }, angle: -0.85, len: 0.1 },
    { at: { x: 0.17, y: -0.78 }, angle: -1.25, len: 0.08 },
    { at: { x: -0.27, y: -0.45 }, angle: 2.6, len: 0.06 },
    { at: { x: 0.27, y: -0.45 }, angle: 0.5, len: 0.06 },
];

function shard(g: CanvasRenderingContext2D, s: Shard, H: number, grow: number) {
    const len = s.len * H * grow;

    const w = len * 0.28;

    const c = Math.cos(s.angle);

    const sn = Math.sin(s.angle);

    const x = s.at.x * H;

    const y = s.at.y * H;

    polyPath(g, [
        { x: x - sn * w, y: y + c * w },
        { x: x + c * len, y: y + sn * len },
        { x: x + sn * w, y: y - c * w },
    ]);
    g.fillStyle = 'rgba(225,248,255,0.92)';
    g.fill();
    g.strokeStyle = 'rgba(90,170,220,0.9)';
    g.lineWidth = 0.8;
    g.stroke();
}

export interface Spot {
    x: number;
    ground: number;
    H: number;
}

/** Waves rolling up inside the body (clipped to `outline`, in the figure's frame). */
function innerWaves(
    g: CanvasRenderingContext2D,
    H: number,
    time: number,
    a: number,
    outline: () => void
) {
    g.save();
    outline();
    g.clip();
    g.globalCompositeOperation = 'lighter';
    g.lineWidth = 1.6;

    for (let w = 0; w < 6; w++) {
        const y = -((((time * 0.35 + w / 6) % 1) + 0.02) * H);

        g.strokeStyle = `rgba(200,240,255,${0.55 * a})`;
        g.beginPath();

        for (let sx = -H * 0.32; sx <= H * 0.32; sx += 3)
            g.lineTo(sx, y + Math.sin(sx * 0.25 + time * 6 + w) * H * 0.02);

        g.stroke();
    }

    g.restore();
}

/** Frozen into a body of waves and ice, with cold white eyes. */
export function iceBody(
    g: CanvasRenderingContext2D,
    { x, ground, H }: Spot,
    t: number,
    a: number,
    fill: CanvasGradient
) {
    const time = t / 1000;

    const head = figureHead(H);

    const ripple = (p: FxPoint, n: number) => ({
        x: p.x + Math.sin(time * 4 + n * 1.3 + p.y * 0.08) * H * 0.012,
        y: p.y,
    });

    const outline = () => figurePath(g, H, { bulk: 1.1 }, ripple);

    g.save();
    g.translate(x, ground);
    spritePx(g, glow('#4ab0ff'), 0, -H * 0.5, H * 1.1, H * 1.4, 0.55 * a);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = a;
    g.fillStyle = fill;
    outline();
    g.fill();
    innerWaves(g, H, time, a, outline);
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = `rgba(220,248,255,${0.9 * a})`;
    g.lineWidth = 1.2;
    outline();
    g.stroke();
    g.globalAlpha = a;

    for (const s of SHARDS)
        shard(g, s, H, easeOutCubic(clamp01((t - FREEZE_MS) / 300)));

    glowingEyes(g, head, head.r * 0.9, a);

    g.restore();
}

/** Frost glints in the air around it. */
export function frostGlints(
    g: CanvasRenderingContext2D,
    { x, ground, H }: Spot,
    t: number
) {
    const time = t / 1000;

    const glint = envelope(
        clamp01((t - FREEZE_MS) / (TOTAL_MS - FREEZE_MS)),
        0.1,
        0.25
    );

    for (let n = 0; n < 5; n++) {
        const k = (time * 0.9 + n / 5) % 1;

        twinkle(
            g,
            x + Math.sin(n * 2.4) * H * 0.38,
            ground - H * (0.2 + ((n * 0.37) % 0.8)),
            4 * Math.sin(k * Math.PI),
            '#ffffff',
            glint
        );
    }
}
