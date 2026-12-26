import {
    APPEAR_MS,
    drawFall,
    type Fall,
    iceSpikes,
    IMPACT_MS,
    type Run,
} from './icefall-draw';
import type { FxAnimation } from './types';

import { clamp01 } from '@/components/fx/runtime/easing';
import { type FxTarget, perTick, rand } from '@/components/fx/runtime/geometry';
import { stepBodies } from '@/components/fx/runtime/particles/physics';
import { streakBurst } from '@/components/fx/runtime/particles/streaks';
import { emit } from '@/components/fx/runtime/primitives';
import {
    burst,
    impactSplash,
    perTarget,
} from '@/components/fx/runtime/recipes';
import { jaggedShape } from '@/components/fx/runtime/shapes';
import { animateEl, timeline } from '@/components/fx/runtime/stage';
import { glow } from '@/components/fx/runtime/texture';
import { ARCHETYPE_FX } from '@/lib/utils/battle/fx';

const TOTAL_MS = 1600;

const MIST = ['#eaf8ff', '#d6f0ff', '#ffffff'];

const SHAKE: Keyframe[] = [
    { transform: 'none' },
    { transform: 'translate(0, 8px)' },
    { transform: 'translate(-6px, -4px)' },
    { transform: 'translate(5px, 3px)' },
    { transform: 'translate(-2px, -1px)' },
    { transform: 'none' },
];

// The crystal gathers speed towards the ground, trailing mist.
function descend(f: Fall, t: number, dt: number) {
    const { stage, at, ground, start } = f;

    const k = clamp01((t - APPEAR_MS) / (IMPACT_MS - APPEAR_MS));

    const e = k * k;

    f.pos = {
        x: start.x + (at.x - start.x) * e,
        y: start.y + (at.y - 8 - start.y) * e,
    };
    f.size = 2.4 - 1.35 * e;

    if (t > 300)
        perTick(2, dt, () =>
            emit(
                stage,
                {
                    x: at.x + rand(-60, 60),
                    y: ground + rand(-10, 6),
                },
                {
                    tints: MIST,
                    speed: [5, 20],
                    life: [0.5, 0.9],
                    scale: [0.6, 1.4],
                    additive: false,
                    alpha: 0.3,
                    gravity: -15,
                }
            )
        );

    if (t > APPEAR_MS)
        perTick(3, dt, () =>
            emit(stage, f.pos, {
                tints: MIST,
                speed: [10, 40],
                life: [0.3, 0.6],
                scale: [0.9 * f.size, 0.2],
                spread: 10 * f.size,
                additive: false,
                alpha: 0.35,
            })
        );
}

function land(f: Fall) {
    const { stage, palette, critical, target, at, ground, shards } = f;

    f.landed = true;
    void animateEl(
        stage,
        target.el?.closest('[data-fx-clip]') ?? target.el,
        SHAKE,
        { duration: critical ? 460 : 380 }
    );
    void impactSplash(stage, at, palette, {
        flash: critical ? 150 : 120,
        flashMs: 400,
        sheetScale: critical ? 2.4 : 2,
    });

    for (let i = 0; i < (critical ? 26 : 18); i++) {
        const a = rand(-Math.PI * 0.95, -Math.PI * 0.05);

        const speed = rand(160, 360);

        shards.push({
            x: at.x,
            y: at.y,
            vx: Math.cos(a) * speed,
            vy: Math.sin(a) * speed,
            rot: rand(0, 6),
            spin: rand(-14, 14),
            shape: jaggedShape(4, rand(3, 7), 0.5, 0.4),
        });
    }

    burst(stage, at, ['#ffffff', ...palette.tints], critical ? 60 : 40, {
        speed: [60, 300],
        life: [0.4, 0.9],
        gravity: 120,
    });
    void streakBurst(stage, at, {
        colors: ['#ffffff', palette.tints[1] ?? '#c8f1ff'],
        count: critical ? 22 : 14,
        speed: [160, 360],
        life: [0.2, 0.4],
        gravity: 400,
        width: [1, 2],
    });

    for (let n = 0; n < 16; n++)
        emit(
            stage,
            { x: at.x, y: ground },
            {
                tints: MIST,
                speed: [40, 140],
                angle: [-Math.PI, 0],
                life: [0.6, 1.1],
                scale: [0.8, 2],
                drag: 2,
                additive: false,
                alpha: 0.5,
                gravity: -10,
            }
        );
}

function tickFall(f: Fall, t: number, dt: number) {
    if (!f.landed) descend(f, t, dt);

    if (!f.landed && t >= IMPACT_MS) land(f);

    if (f.landed) stepBodies(f.shards, dt, 900, f.ground + 6);
}

async function fall(
    { stage, palette, spec }: Run,
    target: FxTarget,
    first: boolean
) {
    const at = target.at;

    const ground = at.y + 16;

    const start = { x: at.x + 30, y: Math.max(-40, at.y - 220) };

    const f: Fall = {
        stage,
        palette,
        critical: spec.critical,
        target,
        at,
        ground,
        start,
        halo: glow(palette.core),
        white: glow('#ffffff'),
        spikes: iceSpikes(at, ground, spec.critical),
        pos: start,
        size: 2.4,
        landed: false,
        shards: [],
    };

    await timeline(
        stage,
        TOTAL_MS,
        (g, t) => drawFall(g, f, t, first),
        (t, dt) => tickFall(f, t, dt)
    );
}

export const icefall: FxAnimation = (run) =>
    perTarget(
        run.stage,
        run.targets,
        ARCHETYPE_FX.icefall.staggerMs,
        (target, i) => fall(run, target, i === 0)
    );
