import { lightBeam } from '@/components/fx/runtime/beam';
import {
    clamp01,
    easeOutCubic,
    envelope,
} from '@/components/fx/runtime/easing';
import { type FxPoint } from '@/components/fx/runtime/geometry';
import { type Debris } from '@/components/fx/runtime/particles/physics';
import { chainLink, polyPath, twinkle } from '@/components/fx/runtime/shapes';
import { type Stage } from '@/components/fx/runtime/stage';
import { sprite } from '@/components/fx/runtime/texture';
import { ARCHETYPE_FX } from '@/lib/utils/battle/fx';

export const WASH_AT = ARCHETYPE_FX.cleanse.impactMs;

export interface Stain {
    x: number;
    y: number;
    r: number;
    born: number;
    gone: number;
    blob: FxPoint[];
}

interface Shard extends Debris {
    rot: number;
    spin: number;
    shape: FxPoint[];
    color: string;
}

export function chainLinks(a: FxPoint, b: FxPoint) {
    const len = Math.hypot(b.x - a.x, b.y - a.y);

    const n = Math.floor(len / 11);

    return Array.from({ length: n }, (_, i) => ({
        x: a.x + ((b.x - a.x) * (i + 0.5)) / n,
        y: a.y + ((b.y - a.y) * (i + 0.5)) / n,
        flat: i % 2 === 0,
    }));
}

function sigil(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    spin: number,
    alpha: number
) {
    g.save();
    g.translate(x, y);
    g.rotate(spin);
    g.globalAlpha = alpha;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgba(24,8,32,0.75)';
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#a04de0';
    g.lineWidth = 1.6;
    g.shadowColor = '#a04de0';
    g.shadowBlur = 6;
    g.stroke();
    g.beginPath();

    for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + Math.PI / 2;

        g.lineTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7);
    }

    g.closePath();
    g.moveTo(0, -r * 0.7);
    g.lineTo(0, r * 0.35);
    g.stroke();
    g.shadowBlur = 0;
    g.restore();
}

export interface Row {
    at: FxPoint;
    w: number;
    h: number;
}

type Chain = ReturnType<typeof chainLinks>;

/** Ink blots that grow on the row and melt away once washed. */
function inkBlots(
    g: CanvasRenderingContext2D,
    { at }: Row,
    blots: Stain[],
    t: number,
    look: { taint: HTMLCanvasElement; ink: CanvasGradient }
) {
    g.globalCompositeOperation = 'source-over';

    for (const s of blots) {
        const grow = easeOutCubic(clamp01((t - s.born) / 260));

        const melt = clamp01((t - s.gone) / 420);

        const k = grow * (1 - melt);

        if (k <= 0) continue;

        g.save();
        g.translate(at.x + s.x, at.y + s.y + melt * 4);
        g.scale(k, k * (1 - melt * 0.4));
        sprite(g, look.taint, 0, 0, (s.r * 3) / 64, undefined, 0.8);
        g.globalCompositeOperation = 'source-over';
        g.globalAlpha = 1;

        for (const p of s.blob) {
            g.fillStyle = look.ink;
            g.beginPath();
            g.arc(p.x * 0.55, p.y * 0.55, s.r * 0.7, 0, Math.PI * 2);
            g.fill();
        }

        g.restore();
    }
}

/** The two chains wrapping on across the row, link by link. */
function wrappingChains(
    g: CanvasRenderingContext2D,
    { at }: Row,
    chains: Chain[],
    angles: number[],
    t: number
) {
    const wrap = clamp01((t - 150) / 380);

    chains.forEach((links, c) => {
        const n = Math.floor(links.length * wrap);

        for (let l = 0; l < n; l++)
            chainLink(
                g,
                at.x + links[l].x,
                at.y + links[l].y,
                angles[c],
                links[l].flat
            );
    });
}

/** White water pouring out of a clear sky, wider where it lands. */
function waterfall(
    g: CanvasRenderingContext2D,
    { at, w, h }: Row,
    sky: number,
    t: number,
    wash: number,
    halo: HTMLCanvasElement
) {
    const land = at.y + h * 0.4;

    const fall = clamp01((t - WASH_AT + 220) / 220);

    lightBeam(
        g,
        at.x,
        sky,
        sky + (land - sky) * fall,
        w * 0.55,
        wash * 0.85,
        '220,240,255'
    );
    sprite(g, halo, at.x, at.y, (w * 2.6) / 64, (h * 3) / 64, wash * 0.55);
}

/** Shattered links and sigil shards tumble away. */
function tumblingShards(
    g: CanvasRenderingContext2D,
    shards: Shard[],
    t: number
) {
    g.globalCompositeOperation = 'source-over';

    for (const d of shards) {
        g.save();
        g.translate(d.x, d.y);
        g.rotate(d.rot);
        g.globalAlpha = clamp01(1 - (t - WASH_AT - 200) / 900);
        polyPath(g, d.shape);
        g.fillStyle = d.color;
        g.fill();
        g.restore();
    }
}

/** The clean row sparkles, `clean` of the way through. */
function sparkles(
    g: CanvasRenderingContext2D,
    { at, w, h }: Row,
    t: number,
    clean: number
) {
    for (let n = 0; n < 7; n++) {
        const a = n * 2.4 + t / 1200;

        twinkle(
            g,
            at.x + Math.cos(a) * w * (0.4 + (n % 3) * 0.25),
            at.y + Math.sin(a * 1.3) * h * 0.8,
            5 + (n % 2) * 3,
            '#ffffff',
            Math.sin(clean * Math.PI) * (0.5 + 0.5 * Math.sin(t / 90 + n))
        );
    }
}

export interface Curse {
    stage: Stage;
    row: Row;
    blots: Stain[];
    chains: Chain[];
    angles: number[];
    sigils: { x: number; y: number; r: number; spin: number }[];
    shards: Shard[];
    sky: number;
    look: { taint: HTMLCanvasElement; ink: CanvasGradient };
    halo: HTMLCanvasElement;
    broken: boolean;
}

export function drawCurse(
    g: CanvasRenderingContext2D,
    curse: Curse,
    t: number
) {
    const { row, blots, chains, angles, sigils, shards, sky, look, halo } =
        curse;

    const wash = envelope(clamp01((t - WASH_AT + 220) / 1100), 0.18, 0.4);

    // The dark first: blots, then the chains wrapping on, then the sigils.
    inkBlots(g, row, blots, t, look);

    if (!curse.broken) wrappingChains(g, row, chains, angles, t);

    for (const s of sigils) {
        const k = clamp01((t - 280) / 300);

        if (k <= 0 || t > WASH_AT + 260) continue;

        sigil(
            g,
            s.x,
            s.y + Math.sin(t / 220 + s.spin) * 2,
            s.r * easeOutCubic(k),
            s.spin + t / 900,
            k
        );
    }

    if (wash > 0) waterfall(g, row, sky, t, wash, halo);

    tumblingShards(g, shards, t);

    const clean = clamp01((t - WASH_AT - 700) / 900);

    if (clean > 0 && clean < 1) sparkles(g, row, t, clean);
}
