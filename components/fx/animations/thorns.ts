import {
    drawThicket,
    ERUPT_MS,
    PULSES,
    type Thicket,
    type Thorn,
    WITHER_MS,
} from './thorns-draw';
import type { FxAnimation } from './types';

import { halfSize } from '@/components/fx/runtime/anchors';
import {
    chance,
    type FxPoint,
    perTick,
    rand,
} from '@/components/fx/runtime/geometry';
import { motionPath } from '@/components/fx/runtime/motion';
import { streakBurst } from '@/components/fx/runtime/particles/streaks';
import { emit } from '@/components/fx/runtime/primitives';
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

const TOTAL_MS = 2600;

const CRIMSON = ['#ff3a5a', '#c0104a', '#ff7a9a', '#a020a0'];

async function hook(stage: Stage, from: FxPoint, to: FxPoint) {
    const tex = glow('#c0104a');

    let pos = from;

    const hide = show(stage, (g) => {
        sprite(g, tex, pos.x, pos.y, 0.6, undefined, 0.9);
        sprite(g, glow('#ffffff'), pos.x, pos.y, 0.15);
    });

    // It dives into the ground under the foe: the thorns come from below.
    const ground = { x: to.x, y: to.y + 30 };

    await tween(stage, ERUPT_MS, (k, dt) => {
        const e = k ** 1.6;

        pos = {
            x: from.x + (ground.x - from.x) * e,
            y: from.y + (ground.y - from.y) * e - Math.sin(k * Math.PI) * 50,
        };
        perTick(1, dt, () =>
            emit(stage, pos, {
                tints: CRIMSON,
                speed: [5, 25],
                life: [0.25, 0.45],
                scale: [0.3, 0.05],
                spread: 3,
            })
        );
    });
    hide();
}

// A branching vein of pain from a thorn tip inwards across the row.
function vein(from: FxPoint, to: FxPoint): FxPoint[] {
    return Array.from({ length: 7 }, (_, n) => {
        const u = n / 6;

        return {
            x:
                from.x +
                (to.x - from.x) * u +
                rand(-4, 4) * Math.sin(u * Math.PI),
            y:
                from.y +
                (to.y - from.y) * u +
                rand(-4, 4) * Math.sin(u * Math.PI),
        };
    });
}

// A ring of thorns round the foe: the front ones stab up across its lower edge, the ends lean in.
function growSpikes(target: FxPoint, w: number, h: number) {
    const count = Math.max(7, Math.round(w / 12));

    return Array.from({ length: count }, (_, n): Thorn => {
        const u = n / (count - 1);

        const x = target.x + (u * 2 - 1) * (w + 6);

        const edge = Math.abs(u * 2 - 1);

        return {
            x,
            y: target.y + h + 4 - edge * h * 0.4,
            len: h * (1.25 + (1 - edge) * 0.6) * rand(0.85, 1.15),
            width: rand(5, 7.5),
            lean: (u * 2 - 1) * -0.35 + rand(-0.15, 0.15),
            bend: rand(-5, 5),
            born: rand(0, 120),
        };
    });
}

function thicketOf(
    stage: Stage,
    target: FxPoint,
    el: HTMLElement | null,
    label: string
): Thicket {
    const { w, h } = halfSize(el);

    const spikes = growSpikes(target, w, h);

    const veins = spikes
        .filter((_, n) => n % 2 === 0)
        .map((sp) =>
            vein(
                {
                    x: sp.x + Math.sin(sp.lean) * sp.len * 0.8,
                    y: sp.y - sp.len * 0.8,
                },
                {
                    x: target.x + rand(-w * 0.4, w * 0.4),
                    y: target.y + rand(-h * 0.5, h * 0.2),
                }
            )
        );

    const fill = stage.g.createLinearGradient(0, 0, 0, -40);

    fill.addColorStop(0, '#050206');
    fill.addColorStop(0.6, '#1a0610');
    fill.addColorStop(1, '#6a0a2a');

    const throb = glow('#c0104a');

    return { target, w, h, spikes, veins, fill, throb, label };
}

function emitWither(
    stage: Stage,
    { target, w, h }: Thicket,
    t: number,
    dt: number
) {
    if (
        t > WITHER_MS - ERUPT_MS &&
        t < WITHER_MS - ERUPT_MS + 300 &&
        chance(0.6, dt)
    )
        emit(
            stage,
            { x: target.x + rand(-w, w), y: target.y + h },
            {
                tints: ['#1a0610', '#2a0a18'],
                speed: [10, 30],
                angle: [-Math.PI * 0.7, -Math.PI * 0.3],
                life: [0.5, 0.8],
                scale: [0.4, 0.8],
                additive: false,
                alpha: 0.5,
            }
        );
}

// Each pulse jolts the row and flushes it crimson, and it stays a little paler between them.
function writhe(stage: Stage, el: HTMLElement | null) {
    const jolt = motionPath([
        { at: 0, x: 0, y: 0 },
        ...PULSES.flatMap((p) => [
            { at: p - ERUPT_MS - 10, x: 0, y: 0 },
            {
                at: p - ERUPT_MS + 40,
                x: rand(-3, 3),
                y: -3,
                rot: rand(-1.5, 1.5),
            },
            { at: p - ERUPT_MS + 110, x: rand(-2, 2), y: 1 },
            { at: p - ERUPT_MS + 200, x: 0, y: 0 },
        ]),
        { at: TOTAL_MS - ERUPT_MS, x: 0, y: 0 },
    ]);

    const span = TOTAL_MS - ERUPT_MS;

    const flushes: Keyframe[] = [
        { offset: 0, filter: 'none' },
        ...PULSES.flatMap((p, n) => [
            {
                offset: (p - ERUPT_MS - 20) / span,
                filter: n ? 'brightness(.85)' : 'none',
            },
            {
                offset: (p - ERUPT_MS + 60) / span,
                filter: 'brightness(1.25) sepia(1) hue-rotate(-45deg) saturate(3)',
            },
            {
                offset: (p - ERUPT_MS + 300) / span,
                filter: 'brightness(.85)',
            },
        ]),
        { offset: 1, filter: 'none' },
    ];

    return Promise.all([
        animateEl(stage, el, jolt.keyframes, { duration: jolt.duration }),
        animateEl(stage, el, flushes, { duration: span }),
    ]);
}

function bleed(stage: Stage, spikes: Thorn[]) {
    for (const sp of spikes.filter((_, n) => n % 3 === 0))
        void streakBurst(
            stage,
            {
                x: sp.x + Math.sin(sp.lean) * sp.len * 0.9,
                y: sp.y - sp.len * 0.9,
            },
            {
                colors: CRIMSON,
                count: 4,
                speed: [60, 140],
                life: [0.2, 0.4],
                gravity: 300,
            }
        );
}

export const thorns: FxAnimation = ({ stage, from, targets, labels }) =>
    perTarget(stage, targets, 0, async ({ at: target, el }) => {
        await hook(stage, from, target);

        const thicket = thicketOf(stage, target, el, labels.thorns);

        const run = timeline(
            stage,
            TOTAL_MS - ERUPT_MS,
            (g, t) => drawThicket(g, thicket, t),
            (t, dt) => emitWither(stage, thicket, t, dt)
        );

        const writhing = writhe(stage, el);

        for (const p of PULSES)
            schedule(stage, p - ERUPT_MS, () => bleed(stage, thicket.spikes));

        schedule(
            stage,
            0,
            () =>
                void streakBurst(
                    stage,
                    { x: target.x, y: target.y + thicket.h },
                    {
                        colors: ['#3a0a1a', '#6a0a2a', '#ff3a5a'],
                        count: 18,
                        angle: -Math.PI / 2,
                        cone: 1.3,
                        speed: [120, 260],
                        life: [0.25, 0.5],
                        gravity: 500,
                    }
                )
        );

        await Promise.all([run, writhing]);
    });
