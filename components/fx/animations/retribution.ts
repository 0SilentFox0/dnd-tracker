import {
    type Blow,
    drawCracks,
    drawShaft,
    drawSwing,
    FORM_AT,
    headAt,
    SMITE_MS,
} from './retribution-draw';
import type { FxAnimation } from './types';

import { halfSize } from '@/components/fx/runtime/anchors';
import {
    chance,
    farSide,
    type FxPoint,
    rand,
} from '@/components/fx/runtime/geometry';
import { streakBurst } from '@/components/fx/runtime/particles/streaks';
import { emit, flash, ring } from '@/components/fx/runtime/primitives';
import { burst } from '@/components/fx/runtime/recipes';
import {
    animateEl,
    schedule,
    type Stage,
    timeline,
} from '@/components/fx/runtime/stage';
import { GOLD } from '@/components/fx/runtime/swatches';
import { glow } from '@/components/fx/runtime/texture';

const TOTAL_MS = 2500;

const FLAME = ['#ffffff', '#fff6d8', '#ffe9a0'];

const SLAM: Keyframe[] = [
    { transform: 'none', filter: 'none' },
    {
        transform: 'translateY(7px) scaleY(0.92)',
        filter: 'brightness(2.4) sepia(.5)',
        offset: 0.12,
    },
    { transform: 'translate(-3px,-2px)', offset: 0.35 },
    { transform: 'translate(2px,1px)', filter: 'brightness(1.3)', offset: 0.6 },
    { transform: 'none', filter: 'none' },
];

// Gold cracks splitting out from where the hammer lands, flattened onto the row.
function cracks(): FxPoint[][] {
    return Array.from({ length: 8 }, (_, n) => {
        let a = (n / 8) * Math.PI * 2 + rand(-0.25, 0.25);

        let x = 0;

        let y = 0;

        return Array.from({ length: 5 }, () => {
            a += rand(-0.45, 0.45);
            x += Math.cos(a) * rand(9, 15);
            y += Math.sin(a) * rand(4, 7);

            return { x, y };
        });
    });
}

function blowOf(
    stage: Stage,
    from: FxPoint,
    target: FxPoint,
    el: HTMLElement | null
): Blow {
    const { w, h } = halfSize(el);

    // The hammer swings in from the caster's side, where the field has room, pivoting on its handle end.
    const side = -farSide(target, from, stage.layer.clientWidth);

    const pivot = { x: target.x + side * w * 0.55, y: target.y + 12 };

    const raised = -Math.PI / 2 + side * 0.75;

    const drawn = -Math.PI / 2 + side * 1.05;

    const struck = -Math.PI / 2 - side * (Math.PI / 2 - 0.3);

    return {
        stage,
        target,
        w,
        h,
        side,
        pivot,
        raised,
        drawn,
        struck,
        strike: headAt(pivot, struck),
        lines: cracks(),
        halo: glow('#ffd86b'),
    };
}

function emitEmbers({ stage, target, w, h }: Blow, t: number, dt: number) {
    if (t > SMITE_MS && t < TOTAL_MS - 500 && chance(0.5, dt))
        emit(
            stage,
            {
                x: target.x + rand(-w * 0.8, w * 0.8),
                y: target.y + rand(-h * 0.4, h * 0.6),
            },
            {
                tints: GOLD,
                speed: [15, 50],
                angle: [-Math.PI * 0.7, -Math.PI * 0.3],
                life: [0.5, 0.9],
                scale: [0.2, 0.04],
                gravity: -40,
            }
        );
}

// The caster's own blood flares with white flame, the price of the vengeance.
function bloodFlare(stage: Stage, from: FxPoint) {
    for (let n = 0; n < 30; n++) {
        schedule(stage, n * 14, () =>
            emit(
                stage,
                { x: from.x + rand(-70, 70), y: from.y + rand(14, 28) },
                {
                    tints: FLAME,
                    speed: [60, 140],
                    angle: [-Math.PI * 0.58, -Math.PI * 0.42],
                    life: [0.35, 0.65],
                    scale: [0.6, 0.08],
                    gravity: -120,
                    drag: 1.5,
                }
            )
        );
    }

    schedule(stage, 60, () => void flash(stage, from, '#fff6d8', 90, 380));
}

// Sparks are drawn in to where the hammer takes shape.
function gatherHammer({ stage, pivot, raised }: Blow) {
    const formAt = headAt(pivot, raised);

    for (let n = 0; n < 24; n++) {
        const a = rand(0, Math.PI * 2);

        const d = rand(50, 90);

        emit(
            stage,
            {
                x: formAt.x + Math.cos(a) * d,
                y: formAt.y + Math.sin(a) * d * 0.6,
            },
            {
                tints: GOLD,
                speed: [d * 2.4, d * 2.8],
                angle: [a + Math.PI - 0.05, a + Math.PI + 0.05],
                life: [0.32, 0.4],
                scale: [0.3, 0.05],
                drag: 3,
            }
        );
    }
}

function smite({ stage, target, w, h, strike }: Blow, el: HTMLElement | null) {
    const feet = { x: target.x, y: target.y + h };

    void flash(stage, strike, '#fff6d8', 80, 320);
    void ring(stage, feet, '#ffe39a', 700, w * 1.2, 5, 0.3);
    void ring(stage, feet, '#ffffff', 500, w * 0.8, 2, 0.3);
    burst(stage, strike, GOLD, 50, {
        speed: [100, 380],
        gravity: 260,
        scale: [0.5, 0.05],
    });
    void streakBurst(stage, strike, {
        colors: GOLD,
        count: 22,
        angle: -Math.PI / 2,
        cone: 1.4,
        speed: [180, 380],
        life: [0.3, 0.6],
        gravity: 500,
    });

    void animateEl(stage, el, SLAM, { duration: 600, easing: 'ease-out' });
}

export const retribution: FxAnimation = async ({
    stage,
    from,
    to,
    targets,
}) => {
    const target = to[0];

    if (!target) return;

    const el = targets[0].el;

    const blow = blowOf(stage, from, target, el);

    const run = timeline(
        stage,
        TOTAL_MS,
        (g, t) => {
            drawSwing(g, blow, t);

            drawShaft(g, blow, t);

            drawCracks(g, blow, t);

            g.globalAlpha = 1;
        },
        (t, dt) => emitEmbers(blow, t, dt)
    );

    bloodFlare(stage, from);

    schedule(stage, FORM_AT - 40, () => gatherHammer(blow));

    schedule(stage, SMITE_MS, () => smite(blow, el));

    await run;
};
