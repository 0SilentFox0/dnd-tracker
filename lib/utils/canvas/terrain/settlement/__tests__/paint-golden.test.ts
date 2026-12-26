import { describe, expect, it, vi } from 'vitest';

const streams = vi.hoisted(() => ({ ground: (): number => NaN }));

// The ground takes its streams from the key of the settlement; the golden was recorded on the seeds 99 and 5.
vi.mock('@/lib/utils/terrain/settlement/rng', async (original) => {
    const real = await original<typeof import('@/lib/utils/terrain/settlement/rng')>();

    const seeds: [string, number][] = [['rground-', 99], ['gground-', 5]];

    return {
        ...real,
        hashSeed: (key: string) => seeds.find(([start]) => key.startsWith(start))?.[1] ?? real.hashSeed(key),
        mulberry32: (seed: number) => {
            const rnd = real.mulberry32(seed);

            if (seed === 99) streams.ground = rnd;

            return rnd;
        },
    };
});

import { createTrace, tracing2d } from '@/lib/utils/canvas/__tests__/trace';
import { drawDome } from '@/lib/utils/canvas/terrain/settlement/buildings/buildings';
import { drawRoofPart } from '@/lib/utils/canvas/terrain/settlement/buildings/roofs';
import { groundLayer } from '@/lib/utils/canvas/terrain/settlement/ground/cover';
import { type PaintCtx, type SettlementTextures, STY,type StyleKey } from '@/lib/utils/canvas/terrain/settlement/style';
import { drawTree } from '@/lib/utils/canvas/terrain/settlement/trees/trees';
import { emptySettlement } from '@/lib/utils/terrain/settlement/scene';
import type { RoofKind, SBuilding, SPart, STree } from '@/types/maps/terrain';

const ROOFS: RoofKind[] = ['thatch', 'stone', 'terracotta', 'slate', 'moss', 'shingle'];

const pattern = (write: (line: string) => void) => ({ setTransform: (m: unknown) => write(`pattern ${JSON.stringify(m)}`) }) as unknown as CanvasPattern;

function setup(st: StyleKey, textured = true) {
    const trace = createTrace();

    // what is drawn on a scratch canvas is kept apart: when it was drawn does not matter
    const scratch: { size: string; trace: ReturnType<typeof createTrace> }[] = [];

    const avg = Object.fromEntries([...ROOFS, 'lead'].map((rk, i) => [rk, [90 + i * 12, 80 + i * 9, 60 + i * 5]])) as SettlementTextures['avg'];

    const tex: SettlementTextures = {
        biome: textured ? { 'savanna-grass-1': { name: 'savanna' } as unknown as CanvasImageSource } : {},
        pat: textured ? Object.fromEntries([...ROOFS, 'lead'].map((rk) => [rk, pattern(trace.write)])) : {},
        avg,
        roofSrc: {},
    };

    const p: PaintCtx = {
        c: tracing2d(null, trace.write),
        st,
        S: STY[st],
        tex,
        createCanvas: (w, h) => {
            const own = createTrace();

            scratch.push({ size: `${w}x${h}`, trace: own });

            return { width: w, height: h, getContext: () => tracing2d(null, own.write) } as unknown as HTMLCanvasElement;
        },
    };

    return { p, trace, scratch };
}

const house = (patch: Partial<SBuilding> = {}): SBuilding => ({
    id: 1, x: 120, y: 90, w: 34, h: 20, a: 0.4, kind: 'house', rk: 'thatch', tone: 1, tint: 'hsl(30,20%,70%)', ox: 13, oy: 7, ps: 0.13,
    hip: false, ht: 1, chim: false, chimS: [1, -1], dorm: 0, wear: false, wings: [], ...patch,
});

const part = (patch: Partial<SPart> = {}): SPart => ({ x: 120, y: 90, w: 34, h: 20, a: 0.4, ...patch });

describe('settlement painters: golden calls', () => {
    for (const st of ['c', 'p'] as const) {
        it(`trees, ${st}`, () => {
            const { p, trace } = setup(st);

            const steps = Object.fromEntries(
                (['oak', 'birch', 'poplar', 'pine', 'willow', 'bush', 'fruit'] as const).flatMap((sp) =>
                    [0.2, 0.9].map((j) => {
                        drawTree(p, { id: 1, x: 40.5, y: 71.25, r: 9, sp, j });

                        return [`${sp} ${j}`, trace.cut()];
                    })
                )
            );

            drawTree(p, { id: 2, x: 13, y: 17, r: 6 } as STree);

            expect({ ...steps, 'no species': trace.cut() }).toMatchSnapshot();
        });

        for (const textured of [true, false]) {
            it(`roofs and a dome, ${st}, ${textured ? 'textured' : 'plain'}`, () => {
                const { p, trace } = setup(st, textured);

                const steps: Record<string, unknown> = {};

                for (const rk of ROOFS) {
                    for (const [name, b, pt, lift] of [
                        ['plain', house({ rk }), part(), undefined],
                        ['worn', house({ rk, wear: true, x: 77, tint: '#abc' }), part({ x: 77, y: 31, a: 2.2 }), undefined],
                        ['hipped', house({ rk, hip: true, wear: true }), part({ hip: true, a: -1.3 }), undefined],
                        ['tower, lifted', { ...house({ rk }), tintA: 0.12 }, part({ pyr: true, w: 12, h: 12 }), { eave: 6, ridge: 9 }],
                        ['tiny', house({ rk, wear: true }), part({ w: 3, h: 2 }), undefined],
                    ] as const) {
                        drawRoofPart(p, pt, b, lift);
                        steps[`${rk}, ${name}`] = trace.cut();
                    }
                }

                drawDome(p, house({ kind: 'dome' }));
                steps['dome'] = trace.cut();
                drawDome(p, house({ kind: 'dome', r: 25, x: 10, y: 11 }));
                steps['big dome'] = trace.cut();

                expect(steps).toMatchSnapshot();
            });
        }

        it(`ground, ${st}`, () => {
            const steps: Record<string, unknown> = {};

            for (const biome of ['savanna-grass-1', 'jungle-floor-2'] as const) {
                const { p, trace, scratch } = setup(st);

                groundLayer(p, { ...emptySettlement({ w: 460, h: 320 }, '7'), biome, seedKey: `ground-${biome}` });
                steps[biome] = { ...trace.cut(), scratch: scratch.map((s) => ({ size: s.size, ...s.trace.cut() })), next: streams.ground() };
            }

            expect(steps).toMatchSnapshot();
        });
    }
});
