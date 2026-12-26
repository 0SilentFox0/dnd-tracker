import { describe, expect, it } from 'vitest';

import { terrainSceneSchema } from '@/lib/schemas/maps/terrain';
import { generateSettlement } from '@/lib/utils/terrain/generate/settlement';
import { emptyLocationScene, settlementSize } from '@/lib/utils/terrain/settlement/scene';

const house = (id: number) => ({
    id,
    x: 1,
    y: 1,
    w: 20,
    h: 10,
    a: 0,
    kind: 'house',
    rk: 'slate',
    tone: 1,
    tint: 'hsl(1,2%,3%)',
    ox: 0,
    oy: 0,
    ps: 0.12,
    hip: false,
    ht: 1,
    chim: false,
    chimS: [1, -1],
    dorm: 0,
    wear: false,
    wings: [],
});

describe('terrain settlement schema', () => {
    it('accepts an empty location scene', () => {
        expect(terrainSceneSchema.safeParse(emptyLocationScene({ w: 4096, h: 2926 }, 3)).success).toBe(true);
    });

    it('rejects a settlement outside location mode', () => {
        const scene = { ...emptyLocationScene({ w: 4096, h: 2926 }, 3), mode: 'world' as const };

        expect(terrainSceneSchema.safeParse(scene).success).toBe(false);
    });

    it('rejects more than 20000 houses', () => {
        const scene = emptyLocationScene({ w: 4096, h: 2926 }, 3);

        scene.settlement!.houses = Array.from({ length: 20001 }, (_, i) => house(i)) as never;

        expect(terrainSceneSchema.safeParse(scene).success).toBe(false);
    });

    it('accepts a house', () => {
        const scene = emptyLocationScene({ w: 4096, h: 2926 }, 3);

        scene.settlement!.houses = [house(1)] as never;
        scene.settlement!.nextId = 2;

        expect(terrainSceneSchema.safeParse(scene).success).toBe(true);
    });

    describe('editor-breaking input', () => {
        const fresh = () => emptyLocationScene({ w: 4096, h: 2926 }, 3);

        const bad = (mutate: (s: NonNullable<ReturnType<typeof fresh>['settlement']>) => void) => {
            const scene = fresh();

            mutate(scene.settlement!);

            return terrainSceneSchema.safeParse(scene).success;
        };

        it('rejects negative sizes', () => {
            expect(bad((s) => void (s.trees = [{ id: 0, x: 1, y: 1, r: -4, sp: 'oak', j: 0 }]))).toBe(false);
            expect(bad((s) => void (s.houses = [{ ...house(0), w: -3 }] as never))).toBe(false);
            expect(bad((s) => void (s.bridges = [{ id: 0, x: 1, y: 1, a: 0, w: 4, l: -1 }]))).toBe(false);
        });

        it('rejects empty polygons and one-point lines', () => {
            expect(bad((s) => void (s.ponds = [[]]))).toBe(false);
            expect(bad((s) => void (s.wallPoly = []))).toBe(false);
            expect(bad((s) => void (s.river = { pts: [[0, 0]], w: 4 }))).toBe(false);
        });

        it('rejects a gateIdx outside the wall polygon', () => {
            const wall: [number, number][] = [[0, 0], [100, 0], [100, 100]];

            expect(bad((s) => { s.wallPoly = wall; s.gateIdx = [1]; })).toBe(true);
            expect(bad((s) => { s.wallPoly = wall; s.gateIdx = [3]; })).toBe(false);
            expect(bad((s) => { s.wallPoly = wall; s.gateIdx = [-1]; })).toBe(false);
        });

        it('rejects a nextId that does not exceed every id', () => {
            expect(bad((s) => { s.houses = [house(5)] as never; s.nextId = 5; })).toBe(false);
            expect(bad((s) => { s.houses = [house(5)] as never; s.nextId = 6; })).toBe(true);
        });

        it('rejects a settlement whose aspect differs from the scene', () => {
            expect(bad((s) => void (s.h = s.h * 2))).toBe(false);
        });

        it('accepts generated settlements of every kind', () => {
            for (const kind of ['hamlet', 'village', 'town', 'city', 'capital'] as const) {
                const scene = fresh();

                scene.settlement = generateSettlement({ seedKey: '42', kind, ...settlementSize('large', scene.size), wall: kind !== 'hamlet', river: true, coast: false }).settlement;

                expect(terrainSceneSchema.safeParse(scene).success, kind).toBe(true);
            }
        });
    });
});
