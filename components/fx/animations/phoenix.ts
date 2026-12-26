import { bird } from './phoenix-bird';
import type { FxAnimation } from './types';

import { lightBeam } from '@/components/fx/runtime/beam';
import { clamp01, easeOutCubic } from '@/components/fx/runtime/easing';
import { summonSpot } from '@/components/fx/runtime/figure';
import {
    bezier,
    chance,
    type FxPoint,
    perTick,
    rand,
} from '@/components/fx/runtime/geometry';
import { streakBurst } from '@/components/fx/runtime/particles/streaks';
import { emit, flash, ring } from '@/components/fx/runtime/primitives';
import { perTarget } from '@/components/fx/runtime/recipes';
import { schedule, type Stage, timeline } from '@/components/fx/runtime/stage';
import { FLAME } from '@/components/fx/runtime/swatches';
import { glow, spritePx } from '@/components/fx/runtime/texture';
import { ARCHETYPE_FX } from '@/lib/utils/battle/fx';

const THROW_MS = 320;

const RISE_MS = 650;

const CRY_MS = ARCHETYPE_FX.phoenix.impactMs + 250;

const TOTAL_MS = 2700;

const ASH = ['#8a8580', '#6a6560', '#b0aaa2'];

interface Flight {
    stage: Stage;
    from: FxPoint;
    x: number;
    ground: number;
    H: number;
    /** Half the bird's body height. */
    S: number;
    dir: number;
    start: FxPoint;
    peak: FxPoint;
    away: FxPoint;
    embers: FxPoint[];
    pos: FxPoint;
    tilt: number;
}

function flightOf(
    stage: Stage,
    from: FxPoint,
    target: FxPoint,
    el: HTMLElement | null
): Flight {
    const { x, ground, height: H } = summonSpot(el, target);

    const dir = x < stage.layer.clientWidth / 2 ? 1 : -1;

    const S = Math.max(24, H * 0.42);

    const start = { x, y: ground - H * 0.2 };

    const peak = { x, y: Math.max(S * 1.6, ground - H * 1.05) };

    const away = { x: x + dir * H * 1.3, y: peak.y - H * 0.6 };

    const embers: FxPoint[] = Array.from({ length: 6 }, () => ({
        x: rand(-10, 10),
        y: rand(-8, 8),
    }));

    return {
        stage,
        from,
        x,
        ground,
        H,
        S,
        dir,
        start,
        peak,
        away,
        embers,
        pos: start,
        tilt: 0,
    };
}

// A handful of embers thrown down at the caster's feet.
function drawThrown(
    g: CanvasRenderingContext2D,
    { from, x, ground, embers }: Flight,
    thrown: number
) {
    for (const e of embers) {
        const p = bezier(
            from,
            {
                x: (from.x + x) / 2,
                y: Math.min(from.y, ground) - 30,
            },
            { x: x + e.x, y: ground },
            thrown
        );

        spritePx(
            g,
            glow('#ff8a1f'),
            p.x + e.x * thrown,
            p.y + e.y * (1 - thrown),
            10,
            undefined,
            0.9
        );
    }
}

// The column of flame over the battlefield.
function drawPillar(
    g: CanvasRenderingContext2D,
    { x, ground, H }: Flight,
    pillar: number
) {
    lightBeam(
        g,
        x,
        Math.max(-20, ground - H * 1.9),
        ground + 4,
        H * 0.3,
        pillar * 0.8,
        '255,110,25',
        0.3
    );
    lightBeam(
        g,
        x,
        Math.max(-20, ground - H * 1.5),
        ground,
        H * 0.1,
        pillar * 0.7,
        '255,235,160',
        0.3
    );
    spritePx(g, glow('#ff5a10'), x, ground, H * 1.2, H * 0.25, pillar * 0.8);
}

function drawPhoenix(g: CanvasRenderingContext2D, f: Flight, t: number) {
    const time = t / 1000;

    const thrown = clamp01(t / THROW_MS);

    if (thrown < 1) drawThrown(g, f, thrown);

    const pillar =
        clamp01((t - THROW_MS) / 220) *
        (1 - clamp01((t - RISE_MS - 400) / 500));

    if (pillar > 0) drawPillar(g, f, pillar);

    const fly = clamp01((t - RISE_MS) / (TOTAL_MS - RISE_MS - 250));

    if (fly <= 0 || fly >= 1) return;

    const open = easeOutCubic(clamp01((t - RISE_MS - 150) / 450));

    const flap = Math.sin(time * 13) * 0.45 * open;

    const fade = 1 - clamp01((fly - 0.82) / 0.18);

    g.save();
    g.translate(f.pos.x, f.pos.y);
    g.rotate(f.tilt);
    g.globalAlpha = fade;
    bird(g, f.S * (0.6 + 0.4 * clamp01(fly / 0.3)), open, flap, time);
    g.restore();
    g.globalAlpha = 1;
}

// Up out of the fire, hovering for its cry, then away over the field.
function steer(f: Flight, fly: number) {
    const { x, H, dir, start, peak, away } = f;

    const glide = clamp01((fly - 0.62) / 0.38);

    f.pos =
        glide > 0
            ? bezier(
                  peak,
                  { x: peak.x + dir * H * 0.3, y: peak.y },
                  away,
                  glide * glide
              )
            : {
                  x,
                  y:
                      start.y +
                      (peak.y - start.y) * easeOutCubic(clamp01(fly / 0.4)) +
                      Math.sin(fly * 30) * 2,
              };
    f.tilt = dir * glide * 0.5;
}

function tickPhoenix(f: Flight, t: number, dt: number) {
    const { stage, x, ground, H, S } = f;

    const fly = clamp01((t - RISE_MS) / (TOTAL_MS - RISE_MS - 250));

    if (t > THROW_MS && t < RISE_MS + 300)
        perTick(2, dt, () =>
            emit(
                stage,
                {
                    x: x + rand(-H * 0.2, H * 0.2),
                    y: ground - rand(0, H * 0.6),
                },
                {
                    tints: FLAME,
                    speed: [80, 200],
                    angle: [-Math.PI * 0.6, -Math.PI * 0.4],
                    life: [0.4, 0.8],
                    scale: [0.6, 0.08],
                    gravity: -140,
                }
            )
        );

    if (fly <= 0 || fly >= 1) return;

    steer(f, fly);

    const { pos } = f;

    if (chance(0.7, dt))
        emit(
            stage,
            {
                x: pos.x + rand(-S * 0.3, S * 0.3),
                y: pos.y + S * rand(0.6, 1.1),
            },
            {
                tints: FLAME,
                speed: [10, 40],
                angle: [Math.PI * 0.3, Math.PI * 0.7],
                life: [0.3, 0.6],
                scale: [0.22, 0.04],
                gravity: -60,
            }
        );

    // Its fire burns down to ash at the end: even death only sends it back for a moment.
    if (fly > 0.8)
        perTick(2, dt, () =>
            emit(
                stage,
                {
                    x: pos.x + rand(-S * 0.4, S * 0.4),
                    y: pos.y + rand(-S * 0.2, S * 0.2),
                },
                {
                    tints: ASH,
                    speed: [10, 30],
                    angle: [Math.PI * 0.3, Math.PI * 0.7],
                    life: [0.6, 1],
                    scale: [0.2, 0.08],
                    gravity: 40,
                    additive: false,
                    alpha: 0.8,
                }
            )
        );
}

function ignite({ stage, x, ground, H }: Flight) {
    void flash(stage, { x, y: ground - H * 0.4 }, '#ff8a1f', H * 1.8, 520);
    void ring(stage, { x, y: ground }, '#ffb040', 700, H * 0.8, 3, 0.25);
    void streakBurst(
        stage,
        { x, y: ground },
        {
            colors: FLAME,
            count: 20,
            angle: -Math.PI / 2,
            cone: 0.8,
            speed: [160, 340],
            gravity: 260,
        }
    );
}

// The cry: rings of sound and a flare from the beak.
function cry(f: Flight) {
    const { stage, S } = f;

    void flash(stage, f.pos, '#ffd25a', S * 2.4, 450);

    for (let n = 0; n < 3; n++)
        schedule(
            stage,
            n * 110,
            () =>
                void ring(
                    stage,
                    { x: f.pos.x, y: f.pos.y - S * 0.4 },
                    '#ffe08a',
                    520,
                    S * (0.9 + n * 0.3),
                    2
                )
        );
}

export const phoenix: FxAnimation = ({ stage, from, targets }) =>
    perTarget(stage, targets, 0, async ({ at: target, el }) => {
        const f = flightOf(stage, from, target, el);

        const run = timeline(
            stage,
            TOTAL_MS,
            (g, t) => drawPhoenix(g, f, t),
            (t, dt) => tickPhoenix(f, t, dt)
        );

        schedule(stage, THROW_MS, () => ignite(f));
        schedule(stage, CRY_MS, () => cry(f));

        await run;
    });
