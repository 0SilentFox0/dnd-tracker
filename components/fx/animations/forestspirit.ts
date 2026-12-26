import { stag } from './forestspirit-stag';
import type { FxAnimation } from './types';

import { faceOf, halfSize } from '@/components/fx/runtime/anchors';
import {
    clamp01,
    easeOutCubic,
} from '@/components/fx/runtime/easing';
import { chance, type FxPoint, rand } from '@/components/fx/runtime/geometry';
import { glowPulse } from '@/components/fx/runtime/motion';
import { emit, ring } from '@/components/fx/runtime/primitives';
import { perTarget } from '@/components/fx/runtime/recipes';
import {
    animateEl,
    schedule,
    type Stage,
    timeline,
} from '@/components/fx/runtime/stage';
import { glow, spritePx } from '@/components/fx/runtime/texture';
import { ARCHETYPE_FX } from '@/lib/utils/battle/fx';
import { clamp } from '@/lib/utils/common/clamp';
import { smoothUnit } from '@/lib/utils/common/geometry/easing';

const FORM_MS = 350;

const BREATH_MS = ARCHETYPE_FX.forestspirit.impactMs;

const TOTAL_MS = 2700;

const BREATH = ['#e8fff0', '#b8f0c8', '#8fe0a8'];

const FIREFLY = '#e8ff7a';

const SOOTHE = glowPulse('#8fe0a8', {
    brightness: 1.25,
    saturate: 1.2,
    peak: 0.35,
});

interface Firefly {
    orbit: number;
    speed: number;
    phase: number;
}

interface Spirit {
    stage: Stage;
    from: FxPoint;
    target: FxPoint;
    w: number;
    ground: number;
    face: FxPoint;
    /** The stag's height and the x it stands at. */
    S: number;
    sx: number;
    flies: Firefly[];
    tips: FxPoint[];
    muzzle: FxPoint;
}

function spiritOf(
    stage: Stage,
    from: FxPoint,
    target: FxPoint,
    el: HTMLElement | null
): Spirit {
    const { w, h } = halfSize(el);

    const ground = target.y + h;

    const face = faceOf(el, target);

    const S = clamp(h * 2.1, 40, (ground - 4) / 1.2);

    const sx = face.x + S * 0.5;

    const flies: Firefly[] = Array.from({ length: 8 }, () => ({
        orbit: rand(10, 26),
        speed: rand(1.5, 3) * (Math.random() < 0.5 ? -1 : 1),
        phase: rand(0, 6),
    }));

    return {
        stage,
        from,
        target,
        w,
        ground,
        face,
        S,
        sx,
        flies,
        tips: [],
        muzzle: { x: sx, y: ground - S * 0.9 },
    };
}

function drawStag(
    g: CanvasRenderingContext2D,
    s: Spirit,
    t: number,
    bow: number,
    appear: number
) {
    const { S, sx, ground } = s;

    g.save();
    g.translate(sx, ground);
    spritePx(g, glow('#5fd27a'), 0, -S * 0.6, S * 1.3, S * 1.1, 0.45 * appear);
    spritePx(
        g,
        glow('#c8ffd8'),
        0,
        -S * 0.55,
        S * 0.8,
        S * 0.35,
        0.35 * appear
    );

    const shimmer = 0.85 + Math.sin((t / 1000) * 5) * 0.15;

    const drawn = stag(g, S, bow, appear * shimmer);

    g.restore();
    s.tips = drawn.tips.map((p) => ({
        x: sx + p.x,
        y: ground + p.y,
    }));
    s.muzzle = {
        x: sx + drawn.muzzle.x,
        y: ground + drawn.muzzle.y,
    };
}

// Fireflies asleep in the antlers wake and drift round the hero.
function drawFireflies(
    g: CanvasRenderingContext2D,
    { target, w, flies, tips, muzzle }: Spirit,
    t: number,
    appear: number
) {
    const time = t / 1000;

    const wake = clamp01((t - BREATH_MS) / 700);

    flies.forEach((f, n) => {
        const tip = tips[n % Math.max(1, tips.length)] ?? muzzle;

        const ox =
            target.x + Math.cos(time * f.speed + f.phase) * (f.orbit + w * 0.6);

        const oy =
            target.y + Math.sin(time * f.speed * 1.3 + f.phase) * f.orbit * 0.6;

        const e = smoothUnit(wake);

        const x = tip.x + (ox - tip.x) * e;

        const y = tip.y + (oy - tip.y) * e;

        const blink = 0.55 + 0.45 * Math.sin(time * 7 + n * 1.7);

        const alpha =
            Math.max(appear, wake * (1 - clamp01((t - TOTAL_MS + 400) / 400))) *
            blink;

        spritePx(g, glow('#c8ff5a'), x, y, 9, undefined, alpha * 0.8);
        spritePx(g, glow(FIREFLY), x, y, 3, undefined, alpha);
    });
}

function drawSpirit(g: CanvasRenderingContext2D, s: Spirit, t: number) {
    const appear =
        easeOutCubic(clamp01((t - FORM_MS) / 600)) *
        (1 - clamp01((t - TOTAL_MS + 600) / 600));

    const bow =
        0.6 *
        clamp01((t - BREATH_MS + 250) / 250) *
        (1 - clamp01((t - BREATH_MS - 700) / 400));

    if (appear > 0) drawStag(g, s, t, bow, appear);

    drawFireflies(g, s, t, appear);

    g.globalAlpha = 1;
}

function emitBreath(
    { stage, from, target, face, sx, muzzle }: Spirit,
    t: number,
    dt: number
) {
    // Green motes drift from the caster to call the spirit.
    if (t < FORM_MS + 200 && chance(0.6, dt))
        emit(
            stage,
            { x: from.x + rand(-8, 8), y: from.y + rand(-8, 8) },
            {
                tints: BREATH,
                speed: [20, 50],
                angle: [
                    Math.atan2(target.y - from.y, sx - from.x) - 0.3,
                    Math.atan2(target.y - from.y, sx - from.x) + 0.3,
                ],
                life: [0.5, 0.8],
                scale: [0.2, 0.04],
            }
        );

    // The breath: a soft resin-scented plume rolling over the hero.
    if (t > BREATH_MS - 50 && t < BREATH_MS + 650) {
        const dx = face.x - muzzle.x;

        const dy = target.y - muzzle.y;

        const a = Math.atan2(dy, dx);

        if (chance(0.8, dt))
            emit(stage, muzzle, {
                tints: ['#8fe0a8', '#6fd090', '#b8f0c8'],
                speed: [40, 80],
                angle: [a - 0.3, a + 0.3],
                life: [0.6, 0.9],
                scale: [0.25, 0.55],
                drag: 1.5,
                alpha: 0.35,
            });
    }
}

export const forestspirit: FxAnimation = ({ stage, from, targets }) =>
    perTarget(stage, targets, 0, async ({ at: target, el }) => {
        const s = spiritOf(stage, from, target, el);

        const run = timeline(
            stage,
            TOTAL_MS,
            (g, t) => drawSpirit(g, s, t),
            (t, dt) => emitBreath(s, t, dt)
        );

        schedule(
            stage,
            FORM_MS,
            () =>
                void ring(
                    stage,
                    { x: s.sx, y: s.ground },
                    '#9ff0a0',
                    700,
                    s.S * 0.5,
                    2,
                    0.25
                )
        );

        schedule(stage, BREATH_MS, () => {
            void animateEl(stage, el, SOOTHE, {
                duration: 1200,
                easing: 'ease-out',
            });
        });

        await run;
    });
