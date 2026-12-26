import {
    CLAMP_MS,
    drawHaul,
    FADE_MS,
    type Haul,
    haulPath,
    type Tendril,
    TOTAL_MS,
} from './slow-draw';
import type { FxAnimation } from './types';

import { halfSize } from '@/components/fx/runtime/anchors';
import { easeOutCubic } from '@/components/fx/runtime/easing';
import {
    arcControl,
    bezier,
    chance,
    farSide,
    type FxPoint,
    perTick,
    rand,
} from '@/components/fx/runtime/geometry';
import { holdFilter } from '@/components/fx/runtime/motion';
import { streakBurst } from '@/components/fx/runtime/particles/streaks';
import { emit, flash } from '@/components/fx/runtime/primitives';
import { perTarget } from '@/components/fx/runtime/recipes';
import {
    animateEl,
    schedule,
    show,
    type Stage,
    timeline,
    tween,
} from '@/components/fx/runtime/stage';
import { glow, sprite } from '@/components/fx/runtime/texture';
import { ARCHETYPE_FX } from '@/lib/utils/battle/fx';

const SMOKE = ['#1a1226', '#2a1e3a', '#120c1a'];

const SPARKS = ['#ffffff', '#d8d4e4', '#9a94aa'];

async function drift(stage: Stage, from: FxPoint, to: FxPoint) {
    const ctrl = arcControl(from, to, 30);

    const halo = glow('#5a3a80');

    let pos = from;

    const hide = show(stage, (g) => {
        sprite(g, halo, pos.x, pos.y, 0.9, undefined, 0.8);
        sprite(g, glow('#0c0812'), pos.x, pos.y, 0.6, undefined, 0.95, false);
    });

    await tween(stage, ARCHETYPE_FX.slow.impactMs, (k, dt) => {
        pos = bezier(from, ctrl, to, easeOutCubic(k));
        perTick(1, dt, () =>
            emit(stage, pos, {
                tints: SMOKE,
                speed: [4, 16],
                life: [0.6, 1],
                scale: [0.5, 0.9],
                spread: 5,
                additive: false,
                alpha: 0.55,
                gravity: 20,
            })
        );
    });
    hide();
}

function haulScene(
    stage: Stage,
    from: FxPoint,
    target: FxPoint,
    el: HTMLElement | null
): Haul {
    const { w, h } = halfSize(el);

    const dir = farSide(target, from, stage.layer.clientWidth);

    const drag = haulPath(dir);

    const cuffs = [
        { x: -dir * w * 0.3, y: -h * 0.15, r: Math.max(7, h * 0.32) },
        { x: -dir * w * 0.02, y: h * 0.5, r: Math.max(7, h * 0.3) },
    ];

    // A shadow rift on the far side, kept inside the layer so the chains never run off it.
    const rift = {
        x: Math.max(
            16,
            Math.min(stage.layer.clientWidth - 16, target.x + dir * (w + 26))
        ),
        y: target.y,
    };

    const tendrils: Tendril[] = Array.from({ length: 5 }, (_, n) => ({
        x: (-0.8 + (1.6 * n) / 4) * w + rand(-5, 5),
        len: h * 1.7 + rand(0, 8),
        phase: rand(0, 6),
        curl: w * rand(0.25, 0.4),
        born: n * 70,
    }));

    return {
        stage,
        target,
        w,
        h,
        dir,
        drag,
        cuffs,
        rift,
        tendrils,
        pool: glow('#100a18'),
    };
}

// Heavy smoke sinking off the row, and dust where its feet scrape as it is hauled back.
function emitHaul(
    { stage, target, w, h, dir, drag }: Haul,
    t: number,
    dt: number
) {
    const m = drag.sample(t);

    if (t < FADE_MS - ARCHETYPE_FX.slow.impactMs && chance(0.5, dt))
        emit(
            stage,
            {
                x: target.x + m.x + rand(-w, w),
                y: target.y + rand(-h, 0),
            },
            {
                tints: SMOKE,
                speed: [4, 12],
                angle: [Math.PI * 0.4, Math.PI * 0.6],
                life: [0.8, 1.3],
                scale: [0.4, 0.9],
                additive: false,
                alpha: 0.45,
                gravity: 30,
            }
        );

    if (
        t > CLAMP_MS - ARCHETYPE_FX.slow.impactMs + 140 &&
        t < 1400 &&
        chance(0.5, dt)
    )
        emit(
            stage,
            {
                x: target.x + m.x - dir * rand(0, w * 0.6),
                y: target.y + h,
            },
            {
                tints: ['#6a6058', '#4a423c'],
                speed: [10, 40],
                angle:
                    dir > 0
                        ? [Math.PI * 1.05, Math.PI * 1.3]
                        : [-Math.PI * 0.3, -Math.PI * 0.05],
                life: [0.5, 0.8],
                scale: [0.3, 0.7],
                additive: false,
                alpha: 0.4,
            }
        );
}

function scheduleCuffs({ stage, target, drag, cuffs }: Haul) {
    for (const [n, cuff] of cuffs.entries()) {
        const when = CLAMP_MS - ARCHETYPE_FX.slow.impactMs + n * 40;

        schedule(stage, when, () => {
            const m = drag.sample(when);

            const at = {
                x: target.x + m.x + cuff.x,
                y: target.y + m.y + cuff.y,
            };

            void flash(stage, at, '#e8e4f4', 26, 220);
            void streakBurst(stage, at, {
                colors: SPARKS,
                count: 12,
                speed: [120, 260],
                life: [0.2, 0.4],
                gravity: 400,
            });
        });
    }
}

function haulRow({ stage, drag }: Haul, el: HTMLElement | null) {
    return Promise.all([
        animateEl(stage, el, drag.keyframes, {
            duration: drag.duration,
            easing: 'ease-in-out',
        }),
        animateEl(
            stage,
            el,
            holdFilter('grayscale(.65) brightness(.72)', 0.25, 0.8),
            { duration: drag.duration }
        ),
    ]);
}

export const slow: FxAnimation = ({ stage, from, targets }) =>
    perTarget(stage, targets, 0, async ({ at: target, el }) => {
        await drift(stage, from, target);

        const haul = haulScene(stage, from, target, el);

        const run = timeline(
            stage,
            TOTAL_MS - ARCHETYPE_FX.slow.impactMs,
            (g, t) => drawHaul(g, haul, t),
            (t, dt) => emitHaul(haul, t, dt)
        );

        scheduleCuffs(haul);

        await Promise.all([run, haulRow(haul, el)]);
    });
