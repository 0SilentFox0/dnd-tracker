import { describe, expect, it, vi } from 'vitest';

const order = vi.hoisted(() => [] as string[]);

vi.mock('@/lib/utils/canvas/terrain/settlement/buildings/buildings', () => ({ drawBuilding: () => order.push('building') }));
vi.mock('@/lib/utils/canvas/terrain/settlement/trees/trees', () => ({ drawTree: () => order.push('tree') }));
vi.mock('@/lib/utils/canvas/terrain/settlement/decor', async (orig) => ({
    ...(await orig<object>()),
    drawStall: () => order.push('stall'),
    drawDecorItem: (_p: unknown, d: { t: string }) => order.push(`decor:${d.t}`),
}));
vi.mock('@/lib/utils/canvas/terrain/settlement/fortif/fortif', async (orig) => ({
    ...(await orig<object>()),
    drawWallRun: () => order.push('wall'),
    drawWallTower: () => order.push('tower'),
    drawGatehouse: () => order.push('gate'),
    drawBaileyWall: () => order.push('bailey'),
}));

import { mockCtx, mockFactory } from '@/lib/utils/canvas/terrain/settlement/__tests__/mock-ctx';
import { paintTop } from '@/lib/utils/canvas/terrain/settlement/paint-top';
import { type PaintCtx, STY } from '@/lib/utils/canvas/terrain/settlement/style';
import { generateSettlement } from '@/lib/utils/terrain/generate/settlement';

const model = (kind: 'town' | 'city' = 'town') =>
    ({ ...generateSettlement({ seedKey: 'alpha', kind, w: 1400, h: 1000, wall: true, river: true, coast: false }).settlement, name: 'Alpha', subtitle: 'Town' });

const ctx = (st: 'c' | 'p', rec = mockCtx(1400, 1000), labels?: { north: string }): PaintCtx => ({
    c: rec.ctx,
    st,
    S: STY[st],
    tex: { biome: {}, pat: {}, avg: { terracotta: [1, 1, 1], slate: [1, 1, 1], shingle: [1, 1, 1], thatch: [1, 1, 1], lead: [1, 1, 1], moss: [1, 1, 1], stone: [1, 1, 1] }, roofSrc: {} },
    createCanvas: mockFactory().createCanvas,
    labels,
});

const texts = (rec: ReturnType<typeof mockCtx>) => rec.calls.filter((c) => c.name === 'fillText').map((c) => c.args[0]);

describe('paintTop order', () => {
    it('draws walls and towers after the buildings and before the trees', () => {
        order.length = 0;
        paintTop(ctx('c'), model(), {} as CanvasImageSource, 1);

        const last = (k: string) => order.lastIndexOf(k);

        expect(order.indexOf('building')).toBeLessThan(order.indexOf('wall'));
        expect(last('wall')).toBeLessThan(order.indexOf('gate'));
        expect(order.slice(order.indexOf('gate'))).toContain('tower');
        expect(last('tower')).toBeLessThan(order.indexOf('tree'));
    });

    it('draws the cartouche and compass last, title only when named', () => {
        order.length = 0;

        const rec = mockCtx(1400, 1000);

        paintTop(ctx('c', rec, { north: 'Пн' }), model(), {} as CanvasImageSource, 1);

        expect(texts(rec)).toEqual(['Alpha', 'T O W N', 'Пн']);

        const bare = mockCtx(1400, 1000);

        paintTop(ctx('c', bare), { ...model(), name: '' }, {} as CanvasImageSource, 1);

        expect(texts(bare)).toEqual(['N']);
    });

    it('uses no radial gradients for towers in ink', () => {
        order.length = 0;

        const rec = mockCtx(1400, 1000);

        paintTop(ctx('p', rec), model(), {} as CanvasImageSource, 1);

        expect(order).toContain('tower');
        expect(rec.calls.filter((c) => c.name === 'createRadialGradient')).toHaveLength(0);
    });
});
