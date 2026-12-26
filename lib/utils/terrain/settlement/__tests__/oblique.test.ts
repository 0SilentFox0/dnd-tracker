import { describe, expect, it } from 'vitest';

import { WALL_SEGMENT_SU } from '@/lib/constants/terrain/settlement';
import { generateSettlement } from '@/lib/utils/terrain/generate/settlement';
import { rectCorners } from '@/lib/utils/terrain/settlement/geometry';
import { liftSu, pickStanding, settlementLookOf, silhouette, standingList, visibleWalls } from '@/lib/utils/terrain/settlement/oblique';
import { emptySettlement } from '@/lib/utils/terrain/settlement/scene';
import type { SBuilding, Settlement } from '@/types/maps/terrain';

const house = (id: number, over: Partial<SBuilding> = {}): SBuilding => ({
    id,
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
    hip: false,
    ht: 1,
    chim: false,
    chimS: [1, -1],
    dorm: 0,
    wear: false,
    wings: [],
    ...over,
});

const city = (): Settlement =>
    generateSettlement({ seedKey: '42', kind: 'city', w: 1400, h: 1000, wall: true, river: false, coast: false }).settlement;

describe('oblique geometry', () => {
    it('shows exactly one south wall of an unrotated rectangle', () => {
        expect(visibleWalls(rectCorners({ x: 0, y: 0, w: 20, h: 10, a: 0 }))).toHaveLength(1);
    });

    it('shows two walls of a rectangle rotated by 30 degrees, in either winding', () => {
        const c = rectCorners({ x: 0, y: 0, w: 20, h: 10, a: Math.PI / 6 });

        expect(visibleWalls(c)).toHaveLength(2);
        expect(visibleWalls(c.slice().reverse())).toHaveLength(2);
    });

    it('lifts by ht times the vertical scale', () => {
        expect(liftSu(2)).toBeCloseTo(2 * 14 * 0.7);
    });

    it('sorts the standing list by base y and cuts walls into short segments', () => {
        const s = city();

        const list = standingList(s);

        expect(list.map((i) => i.baseY)).toEqual(list.map((i) => i.baseY).slice().sort((a, b) => a - b));

        const walls = list.filter((i) => i.t === 'wall');

        expect(walls.length).toBeGreaterThan(10);

        for (const w of walls) if (w.t === 'wall') expect(Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1])).toBeLessThanOrEqual(WALL_SEGMENT_SU + 1e-6);

        expect(list.filter((i) => i.t === 'house')).toHaveLength(s.houses.length);
    });

    it('picks the front building when a tall one in front covers the roof behind', () => {
        const s = { ...emptySettlement({ w: 400, h: 300 }, 'a'), houses: [house(1, { y: 100, ht: 1 }), house(2, { y: 112, ht: 3 })] };

        // Point above the front house's footprint, inside its lifted silhouette and inside the rear house footprint.
        const p: [number, number] = [100, 96];

        expect(silhouette(standingList(s).find((i) => i.id === 2)!).length).toBeGreaterThan(3);
        expect(pickStanding(s, p)?.id).toBe(2);
    });

    it('returns null on bare ground between buildings', () => {
        const s = { ...emptySettlement({ w: 400, h: 300 }, 'a'), houses: [house(1)] };

        expect(pickStanding(s, [300, 250])).toBeNull();
    });

    it('defaults the look to schematic', () => {
        expect(settlementLookOf({})).toBe('schematic');
        expect(settlementLookOf({ stampLook: 'painted' })).toBe('painted');
    });
});
