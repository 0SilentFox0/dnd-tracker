import { mockCtx, mockFactory } from '@/lib/utils/canvas/terrain/settlement/__tests__/mock-ctx';
import { FACADE_KINDS, type FacadeKind } from '@/lib/utils/canvas/terrain/settlement/painted/facade';
import { type PaintCtx, STY } from '@/lib/utils/canvas/terrain/settlement/style';
import type { SBuilding } from '@/types/maps/terrain';

export function paintCtx() {
    const rec = mockCtx(1400, 1000);

    const p: PaintCtx = {
        c: rec.ctx,
        st: 'c',
        S: STY.c,
        tex: { biome: {}, pat: {}, avg: { terracotta: [1, 1, 1], slate: [1, 1, 1], shingle: [1, 1, 1], thatch: [1, 1, 1], lead: [1, 1, 1], moss: [1, 1, 1], stone: [1, 1, 1] }, roofSrc: {} },
        createCanvas: mockFactory().createCanvas,
    };

    return { rec, p };
}

export const facadePatterns = () =>
    Object.fromEntries(FACADE_KINDS.map((k) => [k, { setTransform() {}, k } as unknown as CanvasPattern])) as Record<FacadeKind, CanvasPattern>;

export const makeHouse = (over: Partial<SBuilding> = {}): SBuilding => ({
    id: 3,
    x: 100,
    y: 100,
    w: 24,
    h: 16,
    a: 0,
    kind: 'house',
    rk: 'slate',
    tone: 1,
    tint: '#888',
    ox: 0,
    oy: 0,
    ps: 0.12,
    hip: true,
    ht: 1,
    chim: false,
    chimS: [1, -1],
    dorm: 0,
    wear: false,
    wings: [],
    ...over,
});

export const ys = (calls: { name: string; args: unknown[] }[]): number[] =>
    calls.filter((c) => c.name === 'moveTo' || c.name === 'lineTo').map((c) => c.args[1] as number);
