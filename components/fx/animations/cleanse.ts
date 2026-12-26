import {
    chainLinks,
    type Curse,
    drawCurse,
    type Row,
    type Stain,
    WASH_AT,
} from './cleanse-draw';
import type { FxAnimation } from './types';

import { halfSize } from '@/components/fx/runtime/anchors';
import {
    chance,
    type FxPoint,
    perTick,
    rand,
} from '@/components/fx/runtime/geometry';
import { holdFilter } from '@/components/fx/runtime/motion';
import { stepBodies } from '@/components/fx/runtime/particles/physics';
import { emit, flash, ring } from '@/components/fx/runtime/primitives';
import { perTarget } from '@/components/fx/runtime/recipes';
import { jaggedShape } from '@/components/fx/runtime/shapes';
import {
    animateEl,
    schedule,
    type Stage,
    timeline,
} from '@/components/fx/runtime/stage';
import { glow } from '@/components/fx/runtime/texture';
import { clamp } from '@/lib/utils/common/clamp';

const TOTAL_MS = 2700;

const STEAM = ['#d8d4e0', '#b8b2c4', '#ffffff'];

const WATER = ['#ffffff', '#e8f6ff', '#bfe4ff'];

// Corruption clinging to the hero: ink blots, two chains crossed over the row and hovering hex sigils.
function stains(w: number, h: number): Stain[] {
    return Array.from({ length: 8 }, (_, n) => {
        const r = rand(9, 15);

        return {
            x: rand(-w * 0.8, w * 0.8),
            y: rand(-h * 0.6, h * 0.6),
            r,
            born: n * 50,
            gone: WASH_AT + 80 + n * 70,
            blob: jaggedShape(4, r, 0.5, 0.4),
        };
    });
}

function curseOf(stage: Stage, target: FxPoint, el: HTMLElement | null): Curse {
    const { w, h } = halfSize(el);

    const blots = stains(w, h);

    const chains = [
        chainLinks(
            { x: -w * 0.95, y: -h * 0.85 },
            { x: w * 0.95, y: h * 0.85 }
        ),
        chainLinks(
            { x: -w * 0.95, y: h * 0.85 },
            { x: w * 0.95, y: -h * 0.85 }
        ),
    ];

    const angles = [
        Math.atan2(h * 1.7, w * 1.9),
        Math.atan2(-h * 1.7, w * 1.9),
    ];

    const sigils = [-0.55, 0.55].map((f, n) => ({
        x: target.x + w * f,
        y: target.y - h - 12,
        r: 11,
        spin: n ? 0.6 : -0.4,
    }));

    const sky = clamp(target.y - 300, -30, target.y - h - 40);

    const halo = glow('#fffbe8');

    const ink = stage.g.createRadialGradient(0, 0, 0, 0, 0, 11);

    ink.addColorStop(0, 'rgba(8,2,12,0.95)');
    ink.addColorStop(0.65, 'rgba(24,6,36,0.8)');
    ink.addColorStop(1, 'rgba(60,20,90,0)');

    const look = { taint: glow('#8a2be2'), ink };

    return {
        stage,
        row: { at: target, w, h },
        blots,
        chains,
        angles,
        sigils,
        shards: [],
        sky,
        look,
        halo,
        broken: false,
    };
}

function tickCurse({ stage, row, shards, sky }: Curse, t: number, dt: number) {
    const { at: target, w, h } = row;

    stepBodies(shards, dt, 380);

    if (t > WASH_AT - 100 && t < WASH_AT + 800) {
        perTick(3, dt, () =>
            emit(
                stage,
                {
                    x: target.x + rand(-w * 0.5, w * 0.5),
                    y: sky + rand(0, target.y - sky),
                },
                {
                    tints: WATER,
                    speed: [260, 360],
                    angle: [Math.PI / 2 - 0.05, Math.PI / 2 + 0.05],
                    life: [0.12, 0.25],
                    scale: [0.16, 0.08],
                }
            )
        );

        if (chance(0.6, dt))
            emit(
                stage,
                {
                    x: target.x + rand(-w * 0.8, w * 0.8),
                    y: target.y + h * 0.5,
                },
                {
                    tints: WATER,
                    speed: [40, 120],
                    angle: [-Math.PI * 0.85, -Math.PI * 0.15],
                    life: [0.3, 0.5],
                    scale: [0.18, 0.04],
                    gravity: 300,
                }
            );
    }
}

function shatter(curse: Curse) {
    const {
        stage,
        row: { at },
        chains,
        angles,
        sigils,
        shards,
    } = curse;

    curse.broken = true;

    chains.forEach((links, c) => {
        for (const l of links) {
            const out = Math.atan2(l.y, l.x) + rand(-0.5, 0.5);

            const v = rand(80, 200);

            shards.push({
                x: at.x + l.x,
                y: at.y + l.y,
                vx: Math.cos(out) * v,
                vy: Math.sin(out) * v - 60,
                rot: angles[c],
                spin: rand(-10, 10),
                shape: jaggedShape(4, rand(3, 5), 0.3, 0.5),
                color: '#4a4256',
            });
        }
    });

    for (const s of sigils) {
        for (let n = 0; n < 9; n++) {
            const a = (n / 9) * Math.PI * 2;

            shards.push({
                x: s.x,
                y: s.y,
                vx: Math.cos(a) * rand(70, 160),
                vy: Math.sin(a) * rand(70, 160) - 40,
                rot: rand(0, 6),
                spin: rand(-12, 12),
                shape: jaggedShape(3, rand(3, 6), 0.4, 0.4),
                color: '#7a2fb0',
            });
        }

        void flash(stage, s, '#f0e8ff', 50, 300);
    }
}

function steam(stage: Stage, { at }: Row, s: Stain) {
    for (let n = 0; n < 5; n++)
        emit(
            stage,
            { x: at.x + s.x, y: at.y + s.y },
            {
                tints: STEAM,
                speed: [15, 45],
                angle: [-Math.PI * 0.75, -Math.PI * 0.25],
                life: [0.6, 1],
                scale: [0.3, 0.75],
                additive: false,
                alpha: 0.45,
                gravity: -30,
                spread: s.r * 0.6,
            }
        );
}

// The hero looks sick under the curses until the water hits, then lights up clean.
function recover(stage: Stage, el: HTMLElement | null) {
    return [
        animateEl(
            stage,
            el,
            holdFilter('brightness(0.7) saturate(0.35)', 0.35, 0.85),
            { duration: WASH_AT + 300 }
        ),
        animateEl(
            stage,
            el,
            [
                { filter: 'none' },
                { filter: 'brightness(1.6) saturate(1.15)', offset: 0.35 },
                { filter: 'none' },
            ],
            { duration: 1100, delay: WASH_AT + 500, easing: 'ease-out' }
        ),
    ];
}

export const cleanse: FxAnimation = ({ stage, targets }) =>
    perTarget(stage, targets, 0, async ({ at: target, el }) => {
        const curse = curseOf(stage, target, el);

        const { row, blots } = curse;

        const run = timeline(
            stage,
            TOTAL_MS,
            (g, t) => drawCurse(g, curse, t),
            (t, dt) => tickCurse(curse, t, dt)
        );

        schedule(stage, WASH_AT + 200, () => shatter(curse));

        for (const s of blots)
            schedule(stage, s.gone, () => steam(stage, row, s));

        const recovery = recover(stage, el);

        schedule(
            stage,
            WASH_AT + 650,
            () => void ring(stage, target, '#ffffff', 700, row.w * 0.9, 3, 0.45)
        );

        await Promise.all([run, ...recovery]);
    });
