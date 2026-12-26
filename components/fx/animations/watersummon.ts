import type { FxAnimation } from './types';
import {
    FREEZE_MS,
    frostGlints,
    iceBody,
    type Spot,
    TOTAL_MS,
} from './watersummon-body';

import { lightBeam } from '@/components/fx/runtime/beam';
import { clamp01, easeOutCubic } from '@/components/fx/runtime/easing';
import { summonSpot } from '@/components/fx/runtime/figure';
import { chance, perTick, rand } from '@/components/fx/runtime/geometry';
import { streakBurst } from '@/components/fx/runtime/particles/streaks';
import { emit, flash, ring, shoot } from '@/components/fx/runtime/primitives';
import { perTarget } from '@/components/fx/runtime/recipes';
import { schedule, type Stage, timeline } from '@/components/fx/runtime/stage';
import { glow, spritePx } from '@/components/fx/runtime/texture';

const SPOUT_MS = 280;

const SPRAY = ['#ffffff', '#c8f1ff', '#6fd3ff'];

const MIST = ['#e8f6ff', '#cfe8f5', '#b8dcef'];

const ICE = ['#ffffff', '#dff6ff', '#a8e4ff'];

/** A puddle spreading under it, then crusting with frost. */
function puddle(
    g: CanvasRenderingContext2D,
    { x, ground, H }: Spot,
    t: number,
    frozen: number,
    fade: number
) {
    const spread = easeOutCubic(clamp01((t - SPOUT_MS * 0.6) / 400));

    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 0.5 * fade;
    g.fillStyle = frozen > 0 ? '#cfe8f5' : '#1e5a8a';
    g.beginPath();
    g.ellipse(
        x,
        ground,
        H * 0.45 * spread,
        H * 0.08 * spread,
        0,
        0,
        Math.PI * 2
    );
    g.fill();
    spritePx(
        g,
        glow('#6fd3ff'),
        x,
        ground,
        H * 1.1 * spread,
        H * 0.2,
        0.6 * fade
    );
}

/** The water spout: a column wrapped in spiralling currents. */
function waterSpout(
    g: CanvasRenderingContext2D,
    { x, ground, H }: Spot,
    time: number,
    spout: number,
    column: number
) {
    const top = ground - H * 1.25 * easeOutCubic(spout);

    lightBeam(
        g,
        x,
        top,
        ground + 2,
        H * 0.24,
        column * 0.85,
        '90,180,255',
        0.2
    );
    lightBeam(
        g,
        x,
        top + H * 0.1,
        ground,
        H * 0.09,
        column * 0.9,
        '220,245,255',
        0.25
    );
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';

    for (let b = 0; b < 7; b++) {
        const y = ground - (b + 0.5) * ((ground - top) / 7);

        const rx = H * (0.16 + 0.05 * Math.sin(b * 1.3));

        const phase = time * 9 + b * 0.9;

        g.globalAlpha = column * 0.85;
        g.strokeStyle = b % 2 ? '#c8f1ff' : '#6fd3ff';
        g.lineWidth = 2.2;
        g.beginPath();
        g.ellipse(x, y, rx, rx * 0.28, 0, phase, phase + Math.PI * 0.9);
        g.stroke();
    }
}

// Spray tumbling off the top of the spout.
function emitSpray(
    stage: Stage,
    { x, ground, H }: Spot,
    t: number,
    dt: number
) {
    const top = ground - H * 1.25 * easeOutCubic(clamp01((t - SPOUT_MS) / 380));

    perTick(3, dt, () =>
        emit(
            stage,
            {
                x: x + rand(-H * 0.1, H * 0.1),
                y: top + rand(0, 10),
            },
            {
                tints: SPRAY,
                speed: [40, 120],
                angle: [-Math.PI, 0],
                life: [0.4, 0.8],
                scale: [0.3, 0.06],
                gravity: 380,
            }
        )
    );
}

// Cold mist rolling off its feet.
function emitMist(stage: Stage, { x, ground, H }: Spot) {
    const side = Math.random() < 0.5 ? -1 : 1;

    emit(
        stage,
        {
            x: x + side * rand(0, H * 0.15),
            y: ground - rand(0, 6),
        },
        {
            tints: MIST,
            speed: [15, 40],
            angle: side < 0 ? [Math.PI * 0.95, Math.PI * 1.05] : [-0.05, 0.05],
            life: [0.7, 1.1],
            scale: [0.3, 0.6],
            drag: 1.2,
            additive: false,
            alpha: 0.22,
        }
    );
}

function gush(stage: Stage, { x, ground, H }: Spot) {
    void ring(stage, { x, y: ground }, '#9fe0ff', 700, H * 0.6, 3, 0.25);
    void streakBurst(
        stage,
        { x, y: ground },
        {
            colors: SPRAY,
            count: 14,
            angle: -Math.PI / 2,
            cone: 0.7,
            speed: [120, 260],
            gravity: 420,
        }
    );
}

function freeze(stage: Stage, { x, ground, H }: Spot) {
    void flash(stage, { x, y: ground - H * 0.55 }, '#dff6ff', H * 1.3, 420);
    void streakBurst(
        stage,
        { x, y: ground - H * 0.55 },
        {
            colors: ICE,
            count: 16,
            speed: [80, 200],
            gravity: 120,
            life: [0.3, 0.6],
        }
    );
}

function waterFill(g: CanvasRenderingContext2D, H: number) {
    const fill = g.createLinearGradient(0, 0, 0, -H);

    fill.addColorStop(0, 'rgba(20,70,140,0.88)');
    fill.addColorStop(0.5, 'rgba(40,130,210,0.82)');
    fill.addColorStop(1, 'rgba(150,220,255,0.88)');

    return fill;
}

export const watersummon: FxAnimation = ({ stage, from, targets }) =>
    perTarget(stage, targets, 0, async ({ at: target, el }) => {
        const { x, ground, height: H } = summonSpot(el, target);

        const spot: Spot = { x, ground, H };

        const fill = waterFill(stage.g, H);

        const run = timeline(
            stage,
            TOTAL_MS,
            (g, t) => {
                const spout = clamp01((t - SPOUT_MS) / 380);

                const frozen = clamp01((t - FREEZE_MS) / 220);

                const fade = 1 - clamp01((t - TOTAL_MS + 450) / 450);

                if (t > SPOUT_MS * 0.6) puddle(g, spot, t, frozen, fade);

                const column = spout * (1 - frozen);

                if (column > 0) waterSpout(g, spot, t / 1000, spout, column);

                if (frozen <= 0 || fade <= 0) return;

                iceBody(g, spot, t, frozen * fade, fill);
                frostGlints(g, spot, t);
                g.globalAlpha = 1;
            },
            (t, dt) => {
                if (t > SPOUT_MS && t < FREEZE_MS)
                    emitSpray(stage, spot, t, dt);

                if (t > FREEZE_MS && t < TOTAL_MS - 400 && chance(0.35, dt))
                    emitMist(stage, spot);
            }
        );

        void shoot(
            stage,
            from,
            { x, y: ground - 6 },
            SPOUT_MS,
            '#6fd3ff',
            SPRAY
        );

        schedule(stage, SPOUT_MS, () => gush(stage, spot));

        schedule(stage, FREEZE_MS, () => freeze(stage, spot));

        await run;
    });
