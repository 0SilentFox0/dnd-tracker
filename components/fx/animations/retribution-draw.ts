import { lightBeam } from '@/components/fx/runtime/beam';
import { clamp01, easeOutCubic } from '@/components/fx/runtime/easing';
import { type FxPoint } from '@/components/fx/runtime/geometry';
import { type Stage } from '@/components/fx/runtime/stage';
import { sprite } from '@/components/fx/runtime/texture';
import { ARCHETYPE_FX } from '@/lib/utils/battle/fx';

export const SMITE_MS = ARCHETYPE_FX.retribution.impactMs;

export const FORM_AT = 320;

const WIND_AT = 560;

const HEAD_W = 42;

const HEAD_H = 24;

const HANDLE = 46;

const REACH = HANDLE + HEAD_H / 2;

// A war hammer of light; the origin is the end of the handle, the head hangs below it.
function hammer(
    g: CanvasRenderingContext2D,
    alpha: number,
    heat: number
) {
    g.globalAlpha = alpha;
    g.globalCompositeOperation = 'source-over';
    g.shadowColor = '#ffd86b';
    g.shadowBlur = 14 + heat * 16;
    g.fillStyle = '#e8c060';
    g.fillRect(-3, 0, 6, HANDLE);

    const y = HANDLE;

    const grad = g.createLinearGradient(0, y, 0, y + HEAD_H);

    grad.addColorStop(0, '#fffbe8');
    grad.addColorStop(0.45, '#ffe39a');
    grad.addColorStop(1, '#c8901e');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(-HEAD_W / 2 + 4, y);
    g.lineTo(HEAD_W / 2 - 4, y);
    g.lineTo(HEAD_W / 2, y + 4);
    g.lineTo(HEAD_W / 2, y + HEAD_H - 4);
    g.lineTo(HEAD_W / 2 - 4, y + HEAD_H);
    g.lineTo(-HEAD_W / 2 + 4, y + HEAD_H);
    g.lineTo(-HEAD_W / 2, y + HEAD_H - 4);
    g.lineTo(-HEAD_W / 2, y + 4);
    g.closePath();
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = '#fff8e0';
    g.lineWidth = 1.4;
    g.stroke();
    g.strokeStyle = 'rgba(160,110,20,0.8)';
    g.beginPath();
    g.moveTo(-HEAD_W / 2 + 6, y + HEAD_H / 2);
    g.lineTo(HEAD_W / 2 - 6, y + HEAD_H / 2);
    g.stroke();

    if (heat > 0) {
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = alpha * heat * 0.6;
        g.fillStyle = '#ffffff';
        g.fillRect(-HEAD_W / 2, y, HEAD_W, HEAD_H);
    }
}

export interface Blow {
    stage: Stage;
    target: FxPoint;
    w: number;
    h: number;
    side: number;
    pivot: FxPoint;
    /** Hammer angles: formed, drawn back, on the target. */
    raised: number;
    drawn: number;
    struck: number;
    /** Where the head lands. */
    strike: FxPoint;
    lines: FxPoint[][];
    halo: HTMLCanvasElement;
}

export const headAt = (pivot: FxPoint, angle: number) => ({
    x: pivot.x + Math.cos(angle) * REACH,
    y: pivot.y + Math.sin(angle) * REACH,
});

// A smear of light behind the falling head.
function drawSmear(
    g: CanvasRenderingContext2D,
    { pivot, side, drawn }: Blow,
    angle: number
) {
    g.globalCompositeOperation = 'lighter';

    for (const [color, width, alpha] of [
        ['#ffd86b', HEAD_H, 0.45],
        ['#ffffff', 4, 0.8],
    ] as const) {
        g.globalAlpha = alpha;
        g.strokeStyle = color;
        g.lineWidth = width;
        g.beginPath();
        g.arc(
            pivot.x,
            pivot.y,
            REACH,
            side > 0 ? angle : drawn,
            side > 0 ? drawn : angle
        );
        g.stroke();
    }
}

// The hammer: forms out of sparks, draws back and comes down.
export function drawSwing(g: CanvasRenderingContext2D, blow: Blow, t: number) {
    const { pivot, raised, drawn, struck, halo } = blow;

    const form = clamp01((t - FORM_AT) / 260);

    const wind = easeOutCubic(
        clamp01((t - WIND_AT) / (SMITE_MS - WIND_AT - 150))
    );

    const fall = clamp01((t - SMITE_MS + 150) / 150) ** 2;

    const after = clamp01((t - SMITE_MS - 150) / 600);

    if (form <= 0 || after >= 1) return;

    const angle =
        fall > 0
            ? drawn + (struck - drawn) * fall
            : raised + (drawn - raised) * wind;

    const head = headAt(pivot, angle);

    sprite(g, halo, head.x, head.y, 1.8, 1.4, form * (1 - after) * 0.7);

    if (fall > 0 && fall < 1) drawSmear(g, blow, angle);

    g.save();
    g.translate(pivot.x, pivot.y);
    g.rotate(angle - Math.PI / 2);
    g.scale(0.7 + form * 0.3, 0.7 + form * 0.3);
    hammer(g, form * (1 - after), fall);
    g.restore();
}

// A shaft of blinding light comes down with the blow.
export function drawShaft(
    g: CanvasRenderingContext2D,
    { target, w, h, strike }: Blow,
    t: number
) {
    const shaft =
        clamp01((t - SMITE_MS + 120) / 120) *
        (1 - clamp01((t - SMITE_MS - 250) / 650));

    if (shaft > 0)
        lightBeam(
            g,
            strike.x,
            Math.max(-30, target.y - 260),
            target.y + h,
            w * 0.4,
            shaft * 0.7,
            '255,240,190',
            0.3
        );
}

export function drawCracks(
    g: CanvasRenderingContext2D,
    { strike, lines }: Blow,
    t: number
) {
    const glowing =
        clamp01((t - SMITE_MS) / 80) *
        (1 - clamp01((t - SMITE_MS - 400) / 1000));

    if (glowing <= 0) return;

    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';
    g.lineJoin = 'round';

    for (const [color, width] of [
        ['rgba(255,200,90,0.6)', 4],
        ['#fffbe8', 1.4],
    ] as const) {
        g.globalAlpha = glowing;
        g.strokeStyle = color;
        g.lineWidth = width;

        for (const line of lines) {
            g.beginPath();
            g.moveTo(strike.x, strike.y);

            for (const p of line) g.lineTo(strike.x + p.x, strike.y + p.y);

            g.stroke();
        }
    }
}
