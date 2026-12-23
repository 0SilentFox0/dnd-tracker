import {
    clamp01,
    easeOutCubic,
    envelope,
} from '@/components/fx/runtime/easing';
import { bezier, type FxPoint } from '@/components/fx/runtime/geometry';
import { motionPath } from '@/components/fx/runtime/motion';
import {
    chainLink,
    shackle,
    taperedStroke,
} from '@/components/fx/runtime/shapes';
import { type Stage } from '@/components/fx/runtime/stage';
import { spritePx } from '@/components/fx/runtime/texture';
import { ARCHETYPE_FX } from '@/lib/utils/battle/fx';

export const TOTAL_MS = 2600;

const CHAIN_MS = 760;

export const CLAMP_MS = 980;

export const FADE_MS = 2150;

export interface Tendril {
    x: number;
    len: number;
    phase: number;
    curl: number;
    born: number;
}

function chainPoints(a: FxPoint, b: FxPoint, sag: number, upTo: number) {
    const ctrl = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + sag };

    const n = Math.max(2, Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 9));

    const shown = Math.floor(n * upTo);

    return Array.from({ length: shown }, (_, i) => {
        const u = (i + 0.5) / n;

        const p = bezier(a, ctrl, b, u);

        const q = bezier(a, ctrl, b, Math.min(1, u + 0.02));

        return {
            x: p.x,
            y: p.y,
            angle: Math.atan2(q.y - p.y, q.x - p.x),
            flat: i % 2 === 0,
        };
    });
}

export interface Haul {
    stage: Stage;
    target: FxPoint;
    w: number;
    h: number;
    /** ±1: the side the row is hauled to. */
    dir: number;
    drag: ReturnType<typeof haulPath>;
    cuffs: { x: number; y: number; r: number }[];
    rift: FxPoint;
    tendrils: Tendril[];
    pool: HTMLCanvasElement;
}

// The row is hauled back towards the darkness in heavy jerks and only then let go.
export function haulPath(dir: number) {
    return motionPath([
        { at: 0, x: 0, y: 0 },
        { at: CLAMP_MS - ARCHETYPE_FX.slow.impactMs + 160, x: 0, y: 0 },
        {
            at: CLAMP_MS - ARCHETYPE_FX.slow.impactMs + 300,
            x: dir * 8,
            y: 2,
            rot: dir * -2,
        },
        {
            at: CLAMP_MS - ARCHETYPE_FX.slow.impactMs + 520,
            x: dir * 5,
            y: 1,
            rot: dir * 1,
        },
        {
            at: CLAMP_MS - ARCHETYPE_FX.slow.impactMs + 820,
            x: dir * 13,
            y: 3,
            rot: dir * -1.5,
        },
        { at: FADE_MS - ARCHETYPE_FX.slow.impactMs, x: dir * 14, y: 3 },
        { at: TOTAL_MS - ARCHETYPE_FX.slow.impactMs, x: 0, y: 0 },
    ]);
}

function drawTendrils(
    g: CanvasRenderingContext2D,
    { target, h, dir, tendrils }: Haul,
    t: number,
    dx: number,
    fade: number
) {
    // Shadow tendrils coil up out of the pool and around the row.
    for (const td of tendrils) {
        const grow = easeOutCubic(clamp01((t - td.born) / 450));

        if (grow <= 0) continue;

        const base = {
            x: target.x + dx + td.x,
            y: target.y + h * 0.95,
        };

        // Each one rises and hooks over towards the rift, as if hauling the row in.
        const pts = Array.from({ length: 13 }, (_, n) => {
            const u = (n / 12) * grow;

            return {
                x:
                    base.x +
                    dir * (1 - Math.cos((u * Math.PI) / 2)) * td.curl +
                    Math.sin(u * 4 + t / 420 + td.phase) * 3,
                y: base.y - Math.sin((u * Math.PI) / 2) * td.len,
            };
        });

        g.globalAlpha = fade;
        g.globalCompositeOperation = 'source-over';
        g.lineCap = 'round';
        taperedStroke(g, pts, 'rgba(120,80,175,0.6)', 12, 0.85, 1.8);
        taperedStroke(g, pts, '#0c0712', 8.5, 0.9, 1);
    }
}

function drawRift(
    g: CanvasRenderingContext2D,
    { rift, pool }: Haul,
    t: number
) {
    const open = envelope(
        clamp01(
            (t - (CHAIN_MS - ARCHETYPE_FX.slow.impactMs) + 200) /
                (TOTAL_MS - CHAIN_MS)
        ),
        0.12,
        0.25
    );

    if (open > 0) {
        spritePx(g, pool, rift.x, rift.y, 44, 64, open, false);
        g.globalCompositeOperation = 'lighter';
        g.strokeStyle = '#7a4ab0';
        g.lineWidth = 1.6;

        for (let n = 0; n < 3; n++) {
            const a = -t / 260 + (n * Math.PI * 2) / 3;

            g.globalAlpha = open * 0.8;
            g.beginPath();
            g.ellipse(rift.x, rift.y, 9 + n * 4, 18 + n * 6, 0, a, a + 2);
            g.stroke();
        }
    }
}

// Chains lash out of the rift on the far side and lock iron cuffs onto the row.
function drawChains(
    g: CanvasRenderingContext2D,
    { target, dir, cuffs, rift }: Haul,
    t: number,
    m: FxPoint,
    fade: number
) {
    const reach = clamp01(
        (t - (CHAIN_MS - ARCHETYPE_FX.slow.impactMs)) / (CLAMP_MS - CHAIN_MS)
    );

    if (reach <= 0) return;

    cuffs.forEach((cuff, n) => {
        const end = {
            x: target.x + m.x + cuff.x,
            y: target.y + m.y + cuff.y,
        };

        const tight = clamp01(
            (t - (CLAMP_MS - ARCHETYPE_FX.slow.impactMs) - 120) / 200
        );

        const start = { x: rift.x, y: rift.y + (n ? 8 : -8) };

        g.globalAlpha = fade;

        for (const l of chainPoints(
            start,
            end,
            18 * (1 - tight) + 2,
            easeOutCubic(reach)
        ))
            chainLink(g, l.x, l.y, l.angle, l.flat, 0.9, '#9a96aa');

        if (reach >= 1) {
            const snap = clamp01(
                (t - (CLAMP_MS - ARCHETYPE_FX.slow.impactMs)) / 120
            );

            g.globalAlpha = fade;
            shackle(
                g,
                end.x,
                end.y,
                cuff.r * (1.5 - 0.5 * snap),
                Math.PI / 2 + dir * 0.25
            );
        }
    });
}

export function drawHaul(g: CanvasRenderingContext2D, haul: Haul, t: number) {
    const { target, w, h, drag, pool } = haul;

    const m = drag.sample(t);

    const fade =
        1 - clamp01((t - (FADE_MS - ARCHETYPE_FX.slow.impactMs)) / 400);

    const rise = envelope(
        clamp01(t / (TOTAL_MS - ARCHETYPE_FX.slow.impactMs)),
        0.12,
        0.2
    );

    spritePx(
        g,
        pool,
        target.x + m.x,
        target.y + h,
        w * 2.8,
        h * 1.3,
        rise * 0.9,
        false
    );

    drawTendrils(g, haul, t, m.x, fade);

    drawRift(g, haul, t);

    drawChains(g, haul, t, m, fade);

    g.globalAlpha = 1;
}
