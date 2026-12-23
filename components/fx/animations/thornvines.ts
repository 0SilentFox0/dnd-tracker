import type { FxAnimation } from './types';

import { halfSize } from '@/components/fx/runtime/anchors';
import { clamp01, easeOutCubic } from '@/components/fx/runtime/easing';
import { chance, type FxPoint, rand } from '@/components/fx/runtime/geometry';
import { emit, shoot } from '@/components/fx/runtime/primitives';
import { perTarget } from '@/components/fx/runtime/recipes';
import { dropPath } from '@/components/fx/runtime/shapes';
import {
    animateEl,
    schedule,
    type Stage,
    timeline,
} from '@/components/fx/runtime/stage';
import { ARCHETYPE_FX } from '@/lib/utils/battle/fx';
import { clamp } from '@/lib/utils/common/clamp';

const SEED_MS = 300;

const BIND_MS = ARCHETYPE_FX.thornvines.impactMs;

const TOTAL_MS = 2600;

const SPIT = ['#c8e04a', '#6a9a20', '#3a5a10'];

const SAP = ['#f2e24a', '#d8c020', '#b8a010'];

// Each tightening squeezes the row a little harder.
const SQUEEZE: Keyframe[] = [
    { transform: 'none' },
    { transform: 'scale(1.02,0.93)', offset: 0.12 },
    { transform: 'scale(1,0.97)', offset: 0.3 },
    { transform: 'scale(1.025,0.91)', offset: 0.48 },
    { transform: 'scale(1,0.97)', offset: 0.66 },
    { transform: 'none' },
];

interface Vine {
    phase: number;
    turns: number;
    fromLeft: boolean;
    width: number;
}

interface Drop extends FxPoint {
    vy: number;
    size: number;
}

interface Coil {
    stage: Stage;
    target: FxPoint;
    w: number;
    h: number;
    ground: number;
    left: number;
    span: number;
    vines: Vine[];
    thorns: { vine: number; u: number; side: number }[];
    drops: Drop[];
    /** How far the coils stand off the row; shrinks as they tighten. */
    amp: number;
}

// A point on a vine at u ∈ [0, 1] of its length; `depth` > 0 is the front of the row.
function vinePoint(
    { target, h, ground, left, span, amp }: Coil,
    v: Vine,
    u: number
) {
    const a = v.phase + u * v.turns * Math.PI * 2;

    const rise = Math.max(0, 1 - u / 0.16) ** 2;

    const coil =
        amp * Math.min(1, u / 0.14) * (1 + 0.15 * Math.sin(u * 11 + v.phase));

    return {
        x: left + (v.fromLeft ? u : 1 - u) * span,
        y: target.y + (ground - target.y) * rise + Math.sin(a) * coil * h,
        depth: Math.cos(a),
    };
}

function coilOf(stage: Stage, target: FxPoint, el: HTMLElement | null): Coil {
    const { w, h } = halfSize(el);

    const ground = target.y + h;

    const left = target.x - w - 6;

    const span = w * 2 + 12;

    // Shoots rise from the ground at either end and coil round the row, each a little differently.
    const turns = clamp(w / 40, 1.5, 3);

    const vines = [
        { phase: 0, turns, fromLeft: true, width: 1 },
        { phase: Math.PI, turns: turns * 0.85, fromLeft: false, width: 1 },
        {
            phase: Math.PI / 2,
            turns: turns * 1.15,
            fromLeft: true,
            width: 0.6,
        },
    ];

    const thorns = Array.from({ length: 30 }, (_, n) => ({
        vine: n % 3,
        u: 0.1 + ((n + 0.5) / 30) * 0.9 + rand(-0.01, 0.01),
        side: n % 4 < 2 ? 1 : -1,
    }));

    return {
        stage,
        target,
        w,
        h,
        ground,
        left,
        span,
        vines,
        thorns,
        drops: [],
        amp: 0,
    };
}

function drawVine(
    g: CanvasRenderingContext2D,
    c: Coil,
    v: Vine,
    grown: number,
    front: boolean
) {
    const steps = 70;

    for (let n = 0; n < steps * grown; n++) {
        const a = vinePoint(c, v, n / steps);

        const b = vinePoint(c, v, Math.min(grown, (n + 1) / steps));

        if (a.depth > 0 !== front) continue;

        const shade = front ? 1 : 0.55;

        const root = 1 + (1 - n / steps) * 0.6;

        g.strokeStyle = `rgba(12,30,8,${shade})`;
        g.lineWidth = 5.2 * v.width * root;
        g.beginPath();
        g.moveTo(a.x, a.y);
        g.lineTo(b.x, b.y);
        g.stroke();
        g.strokeStyle = front ? '#3c6a1e' : '#24401a';
        g.lineWidth = 3.2 * v.width * root;
        g.stroke();
    }
}

// Thorns along the front turns, beaded with yellow sap once the vines bind.
function thornsWithSap(
    g: CanvasRenderingContext2D,
    c: Coil,
    grown: number,
    t: number
) {
    for (const th of c.thorns) {
        if (th.u > grown) continue;

        const p = vinePoint(c, c.vines[th.vine], th.u);

        if (p.depth <= 0) continue;

        const len = (th.vine === 2 ? 4.5 : 7) * clamp01((grown - th.u) / 0.08);

        g.fillStyle = '#16260c';
        g.beginPath();
        g.moveTo(p.x - 2.4, p.y);
        g.lineTo(p.x + th.side * 2, p.y - th.side * len);
        g.lineTo(p.x + 2.4, p.y);
        g.closePath();
        g.fill();

        if (t > BIND_MS) {
            g.fillStyle = '#f2e24a';
            g.beginPath();
            g.arc(
                p.x + th.side * 0.8,
                p.y - th.side * len * 0.75,
                1.3,
                0,
                Math.PI * 2
            );
            g.fill();
        }
    }
}

function drawCoil(g: CanvasRenderingContext2D, c: Coil, t: number) {
    const grown = easeOutCubic(clamp01((t - SEED_MS) / (BIND_MS - SEED_MS)));

    const wither = clamp01((t - TOTAL_MS + 500) / 500);

    if (grown <= 0) return;

    g.globalCompositeOperation = 'source-over';
    g.lineCap = 'round';
    g.globalAlpha = 1 - wither;

    for (const v of c.vines) drawVine(g, c, v, grown, false);

    for (const v of c.vines) drawVine(g, c, v, grown, true);

    thornsWithSap(g, c, grown, t);

    for (const d of c.drops) {
        g.fillStyle = '#e8d030';
        dropPath(g, d.x, d.y, d.size, 2.2);
        g.fill();
    }

    g.globalAlpha = 1;
}

// Yellow sap oozing from the thorns and dripping.
function dripSap(c: Coil, t: number, dt: number) {
    const { thorns, drops, ground } = c;

    if (t > BIND_MS + 100 && t < TOTAL_MS - 600 && chance(0.25, dt)) {
        const th = thorns[Math.floor(rand(0, thorns.length))];

        const p = vinePoint(c, c.vines[th.vine], th.u);

        if (p.depth > 0)
            drops.push({
                x: p.x,
                y: p.y + 2,
                vy: 0,
                size: rand(1.4, 2.2),
            });
    }

    for (const d of drops) {
        d.vy += 260 * dt;
        d.y += d.vy * dt;
    }

    for (let n = drops.length - 1; n >= 0; n--)
        if (drops[n].y > ground + 14) drops.splice(n, 1);
}

function tickCoil(c: Coil, t: number, dt: number) {
    const { stage, target, w, h } = c;

    // The coils close in at the bind and pulse tighter with every struggle.
    const tight = clamp01((t - BIND_MS) / 160);

    c.amp =
        1.2 -
        0.35 * tight +
        Math.max(0, Math.sin(((t - BIND_MS) / 650) * Math.PI * 2)) *
            0.06 *
            tight;

    dripSap(c, t, dt);

    if (t > BIND_MS && t < TOTAL_MS - 500 && chance(0.3, dt))
        emit(
            stage,
            {
                x: target.x + rand(-w, w),
                y: target.y + rand(-h, h),
            },
            {
                tints: SAP,
                speed: [8, 20],
                angle: [-Math.PI * 0.7, -Math.PI * 0.3],
                life: [0.5, 0.8],
                scale: [0.18, 0.05],
                gravity: -15,
            }
        );
}

function breakGround({ stage, left, span, ground }: Coil) {
    for (let n = 0; n < 14; n++)
        emit(
            stage,
            { x: left + rand(0, span * 0.3), y: ground },
            {
                tints: ['#5a4a2a', '#3a3018', '#6a7a3a'],
                speed: [20, 70],
                angle: [-Math.PI * 0.9, -Math.PI * 0.1],
                life: [0.5, 0.8],
                scale: [0.4, 0.7],
                drag: 2,
                additive: false,
                alpha: 0.6,
            }
        );
}

export const thornvines: FxAnimation = ({ stage, from, targets }) =>
    perTarget(stage, targets, 0, async ({ at: target, el }) => {
        const coil = coilOf(stage, target, el);

        const run = timeline(
            stage,
            TOTAL_MS,
            (g, t) => drawCoil(g, coil, t),
            (t, dt) => tickCoil(coil, t, dt)
        );

        void shoot(
            stage,
            from,
            { x: target.x - coil.w * 0.6, y: coil.ground },
            SEED_MS,
            '#6a9a20',
            SPIT,
            4
        );

        schedule(stage, SEED_MS, () => breakGround(coil));

        schedule(stage, BIND_MS, () => {
            void animateEl(stage, el, SQUEEZE, {
                duration: 1300,
                easing: 'ease-out',
            });
        });

        await run;
    });
