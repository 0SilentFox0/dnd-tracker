import { describe, expect, it, vi } from 'vitest';

const order = vi.hoisted(() => [] as string[]);

vi.mock('@/lib/utils/canvas/terrain/settlement/painted/building', () => ({ drawBuildingOblique: (_p: unknown, b: { id: number }) => order.push(`house${b.id}`) }));
vi.mock('@/lib/utils/canvas/terrain/settlement/painted/fortif', () => ({
    drawTowerOblique: () => order.push('tower'),
    drawGateOblique: () => order.push('gate'),
    drawWallSegmentOblique: () => order.push('wall'),
}));
vi.mock('@/lib/utils/canvas/terrain/settlement/painted/props', () => ({
    drawTreeStanding: () => order.push('tree'),
    drawDecorStanding: () => order.push('decor'),
}));
vi.mock('@/lib/utils/canvas/terrain/settlement/painted/boats', () => ({
    drawBoatStanding: () => order.push('boat'),
    drawDockStanding: () => order.push('dock'),
}));
vi.mock('@/lib/utils/canvas/terrain/settlement/ground/items', () => ({ drawGroundFlat: () => order.push('ground') }));
vi.mock('@/lib/utils/canvas/terrain/settlement/paint-top', () => ({
    drawGateRoads: () => order.push('gate-roads'),
    clearRiverCrossings: () => order.push('river'),
    startTop: () => undefined,
    castShadows: () => order.push('shadows'),
}));
vi.mock('@/lib/utils/canvas/terrain/settlement/decor', () => ({ drawStall: () => order.push('stall'), drawDecorItem: () => order.push('decor') }));

import { paintCtx } from '@/lib/utils/canvas/terrain/settlement/painted/__tests__/support';
import { makeHouse } from '@/lib/utils/canvas/terrain/settlement/painted/__tests__/support';
import { paintTopPainted } from '@/lib/utils/canvas/terrain/settlement/painted/paint-top';
import { emptySettlement } from '@/lib/utils/terrain/settlement/scene';
import type { Settlement } from '@/types/maps/terrain';

const village = (over: Partial<Settlement>): Settlement => ({ ...emptySettlement({ w: 400, h: 300 }, 'seed'), name: 'A', subtitle: 'B', ...over });

describe('paintTopPainted', () => {
    it('stands objects up in base-y order: a tree in front of a house covers it', () => {
        order.length = 0;

        const { p } = paintCtx();

        const s = village({
            houses: [makeHouse({ id: 1, y: 100 })],
            trees: [{ id: 9, x: 100, y: 200, r: 10, sp: 'oak', j: 0.5 }, { id: 10, x: 100, y: 40, r: 10, sp: 'oak', j: 0.5 }],
        });

        paintTopPainted(p, s, {} as CanvasImageSource, 1);
        expect(order.filter((o) => o === 'tree' || o.startsWith('house'))).toEqual(['tree', 'house1', 'tree']);
    });

    it('lays flat ground items and shadows before the first standing object', () => {
        order.length = 0;

        const { p } = paintCtx();

        paintTopPainted(p, village({ houses: [makeHouse({ id: 1 })] }), {} as CanvasImageSource, 1);
        expect(order.indexOf('ground')).toBeLessThan(order.indexOf('shadows'));
        expect(order.indexOf('shadows')).toBeLessThan(order.indexOf('house1'));
    });

    it('draws no cartouche or compass for bare thumbnails and no wall roads in an unwalled village', () => {
        order.length = 0;

        const { p, rec } = paintCtx();

        paintTopPainted({ ...p, bare: true }, village({}), {} as CanvasImageSource, 1);
        expect(order).not.toContain('gate-roads');
        expect(rec.calls.some((c) => c.name === 'fillText')).toBe(false);
    });
});
