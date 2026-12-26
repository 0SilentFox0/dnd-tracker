import { describe, expect, it, vi } from 'vitest';

import { mockCtx, mockFactory } from '@/lib/utils/canvas/terrain/settlement/__tests__/mock-ctx';
import { paintBase } from '@/lib/utils/canvas/terrain/settlement/paint-base';
import { paintTop } from '@/lib/utils/canvas/terrain/settlement/paint-top';
import { type PaintCtx, STY } from '@/lib/utils/canvas/terrain/settlement/style';
import { generateSettlement } from '@/lib/utils/terrain/generate/settlement';

vi.mock('@/lib/utils/canvas/terrain/settlement/buildings/buildings', () => ({ drawBuilding: vi.fn() }));
vi.mock('@/lib/utils/canvas/terrain/settlement/trees/trees', () => ({ drawTree: vi.fn() }));

const model = (river: boolean, kind: 'village' | 'town' = 'village') =>
    generateSettlement({ seedKey: 'alpha', kind, w: 1400, h: 1000, wall: true, river, coast: false }).settlement;

const paintCtx = (st: 'c' | 'p', rec = mockCtx(1400, 1000)): PaintCtx => ({
    c: rec.ctx,
    st,
    S: STY[st],
    tex: {
        biome: { 'savanna-grass-1': {} as CanvasImageSource },
        pat: {},
        avg: { terracotta: [1, 1, 1], slate: [1, 1, 1], shingle: [1, 1, 1], thatch: [1, 1, 1], lead: [1, 1, 1], moss: [1, 1, 1], stone: [1, 1, 1] },
        roofSrc: {},
    },
    createCanvas: mockFactory().createCanvas,
});

const count = (rec: ReturnType<typeof mockCtx>, name: string) => rec.calls.filter((c) => c.name === name).length;

describe('paintBase', () => {
    it('draws the ground once and cuts water once when there is water', () => {
        const rec = mockCtx(1400, 1000);

        paintBase(paintCtx('c', rec), model(true));

        expect(count(rec, 'drawImage')).toBe(1);
        expect(rec.sets.filter((s) => s.value === 'destination-out')).toHaveLength(1);
    });

    it('does not cut water without any', () => {
        const rec = mockCtx(1400, 1000);

        const m = { ...model(false), ponds: [] };

        paintBase(paintCtx('c', rec), m);

        expect(rec.sets.filter((s) => s.value === 'destination-out')).toHaveLength(0);
    });

    it('ink style uses no patterns for the ground', () => {
        const rec = mockCtx(1400, 1000);

        paintBase(paintCtx('p', rec), model(true));

        expect(count(rec, 'createPattern')).toBe(0);
    });

    it('is deterministic for the same model', () => {
        const a = mockCtx(1400, 1000);

        const b = mockCtx(1400, 1000);

        paintBase(paintCtx('c', a), model(true));
        paintBase(paintCtx('c', b), model(true));

        expect(a.calls.length).toBe(b.calls.length);
        expect(a.hash()).toBe(b.hash());
    });

    it('calls the ground hook after the ground and before the first field', () => {
        const rec = mockCtx(1400, 1000);

        paintBase(paintCtx('c', rec), model(false), { ground: (c) => c.fillRect(-1, -1, 0, 0) });

        const marker = rec.calls.findIndex((c) => c.name === 'fillRect' && (c.args as number[])[0] === -1);

        expect(marker).toBeGreaterThan(rec.calls.findIndex((c) => c.name === 'drawImage'));
        expect(marker).toBeLessThan(rec.calls.findIndex((c) => c.name === 'clip'));
    });
});

describe('paintTop', () => {
    it('paints buildings in ascending y', async () => {
        const { drawBuilding } = await import('@/lib/utils/canvas/terrain/settlement/buildings/buildings');

        const rec = mockCtx(1400, 1000);

        paintTop(paintCtx('c', rec), model(false, 'town'), {} as CanvasImageSource, 1);

        const ys = vi.mocked(drawBuilding).mock.calls.map((c) => c[1].y);

        expect(ys.length).toBeGreaterThan(10);
        expect(ys).toEqual([...ys].sort((a, b) => a - b));
    });
});
