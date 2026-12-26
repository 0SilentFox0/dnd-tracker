import type { FxAnimation } from './types';

import { clamp01, easeOutCubic } from '@/components/fx/runtime/easing';
import {
    type FxPoint,
    type FxTarget,
    rand,
} from '@/components/fx/runtime/geometry';
import { type Debris } from '@/components/fx/runtime/particles/physics';
import { polyPath } from '@/components/fx/runtime/shapes';
import { sprite } from '@/components/fx/runtime/texture';
import { ARCHETYPE_FX } from '@/lib/utils/battle/fx';

export const IMPACT_MS = ARCHETYPE_FX.icefall.impactMs;

export const APPEAR_MS = 150;

interface Shard extends Debris {
    rot: number;
    spin: number;
    shape: FxPoint[];
}

function drawCrystal(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    s: number,
    palette: { core: string; tints: string[] },
    alpha: number
) {
    const prisms: Array<[number, number, number, number]> = [
        [0, 0, 1, 0],
        [-0.42, 0.12, 0.62, -0.35],
        [0.44, 0.08, 0.66, 0.32],
        [-0.18, -0.3, 0.5, -0.12],
        [0.22, -0.28, 0.48, 0.18],
    ];

    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = alpha;

    for (const [dx, dy, k, tilt] of prisms) {
        const w = 16 * s * k;

        const h = 46 * s * k;

        g.save();
        g.translate(x + dx * 30 * s, y + dy * 30 * s);
        g.rotate(tilt);

        const grad = g.createLinearGradient(-w, -h, w, h);

        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.45, palette.tints[1] ?? '#c8f1ff');
        grad.addColorStop(1, palette.tints[3] ?? palette.core);
        g.fillStyle = grad;
        g.beginPath();
        g.moveTo(0, -h);
        g.lineTo(w, -h * 0.35);
        g.lineTo(w * 0.7, h * 0.35);
        g.lineTo(0, h);
        g.lineTo(-w * 0.7, h * 0.35);
        g.lineTo(-w, -h * 0.35);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.85)';
        g.lineWidth = 1.2;
        g.stroke();
        g.beginPath();
        g.moveTo(0, -h);
        g.lineTo(0, h);
        g.moveTo(-w, -h * 0.35);
        g.lineTo(w * 0.7, h * 0.35);
        g.strokeStyle = 'rgba(255,255,255,0.35)';
        g.stroke();
        g.restore();
    }
}

export type Run = Parameters<FxAnimation>[0];

export interface Fall extends Pick<Run, 'stage' | 'palette'> {
    critical: boolean;
    target: FxTarget;
    at: FxPoint;
    ground: number;
    start: FxPoint;
    halo: HTMLCanvasElement;
    white: HTMLCanvasElement;
    spikes: ReturnType<typeof iceSpikes>;
    pos: FxPoint;
    size: number;
    landed: boolean;
    shards: Shard[];
}

export function iceSpikes(at: FxPoint, ground: number, critical: boolean) {
    const spikeCount = critical ? 12 : 9;

    return Array.from({ length: spikeCount }, (_, i) => {
        const a = (i / spikeCount) * Math.PI * 2 + rand(-0.2, 0.2);

        return {
            x: at.x + Math.cos(a) * rand(30, 46),
            y: ground + Math.sin(a) * rand(10, 16),
            h: rand(26, 46),
            w: rand(7, 11),
            lean: Math.cos(a) * 0.35,
        };
    });
}

function drawFalling(
    g: CanvasRenderingContext2D,
    { at, ground, halo, pos, size, palette }: Fall,
    t: number
) {
    const near = clamp01((t - APPEAR_MS) / (IMPACT_MS - APPEAR_MS));

    g.globalAlpha = 0.45 * near;
    g.fillStyle = '#000000';
    g.beginPath();
    g.ellipse(
        at.x,
        ground,
        18 + near * 26,
        (18 + near * 26) * 0.32,
        0,
        0,
        Math.PI * 2
    );
    g.fill();

    if (t > APPEAR_MS) {
        sprite(g, halo, pos.x, pos.y, 3.2 * size, undefined, 0.55);
        drawCrystal(
            g,
            pos.x,
            pos.y,
            size,
            palette,
            clamp01((t - APPEAR_MS) / 120)
        );
    }
}

function drawImpact(
    g: CanvasRenderingContext2D,
    { at, ground, halo, white, palette }: Fall,
    after: number
) {
    const k = clamp01(after / 600);

    sprite(g, white, at.x, at.y, 2.4 + easeOutCubic(k) * 1.6, undefined, 1 - k);
    sprite(g, halo, at.x, at.y, 5, undefined, (1 - k) * 0.7);

    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 1 - clamp01(after / 550);
    g.strokeStyle = palette.tints[0] ?? '#ffffff';
    g.lineWidth = 5 * (1 - clamp01(after / 550)) + 1;
    g.beginPath();

    const r = 14 + easeOutCubic(clamp01(after / 550)) * 120;

    g.ellipse(at.x, ground, r, r * 0.32, 0, 0, Math.PI * 2);
    g.stroke();

    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 0.55 * (1 - clamp01((after - 450) / 450));
    g.fillStyle = palette.tints[1] ?? '#c8f1ff';
    g.beginPath();
    g.ellipse(at.x, ground, 40, 13, 0, 0, Math.PI * 2);
    g.fill();
}

function drawSpikes(
    g: CanvasRenderingContext2D,
    { spikes, palette }: Fall,
    after: number
) {
    const grow = easeOutCubic(clamp01(after / 140));

    const sink = clamp01((after - 550) / 300);

    for (const sp of spikes) {
        const h = sp.h * grow * (1 - sink);

        if (h < 1) continue;

        g.globalAlpha = 0.95;

        const grad = g.createLinearGradient(sp.x, sp.y - h, sp.x, sp.y);

        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(1, palette.tints[2] ?? palette.core);
        g.fillStyle = grad;
        g.beginPath();
        g.moveTo(sp.x - sp.w / 2, sp.y);
        g.lineTo(sp.x + sp.lean * h, sp.y - h);
        g.lineTo(sp.x + sp.w / 2, sp.y);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.8)';
        g.lineWidth = 1;
        g.stroke();
    }
}

function drawShards(
    g: CanvasRenderingContext2D,
    { shards, palette }: Fall,
    after: number
) {
    g.globalAlpha = 1 - clamp01((after - 600) / 300);

    for (const s of shards) {
        g.save();
        g.translate(s.x, s.y);
        g.rotate(s.rot);
        polyPath(g, s.shape);
        g.fillStyle = palette.tints[1] ?? '#c8f1ff';
        g.fill();
        g.strokeStyle = '#ffffff';
        g.lineWidth = 1;
        g.stroke();
        g.restore();
    }
}

export function drawFall(
    g: CanvasRenderingContext2D,
    f: Fall,
    t: number,
    first: boolean
) {
    const after = t - IMPACT_MS;

    const leave = 1 - clamp01((t - 1150) / 450);

    if (first) {
        g.globalCompositeOperation = 'source-over';
        g.globalAlpha = 0.22 * clamp01(t / 300) * leave;
        g.fillStyle = '#021019';
        g.fillRect(0, 0, g.canvas.width, g.canvas.height);
    }

    if (!f.landed) drawFalling(g, f, t);

    if (after >= 0) {
        drawImpact(g, f, after);

        drawSpikes(g, f, after);

        drawShards(g, f, after);
    }

    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
}
