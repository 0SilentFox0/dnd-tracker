import { describe, expect, it } from 'vitest';

import { type BuildingBlockers, collides } from '@/lib/utils/terrain/buildings/collide';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import type { Building } from '@/types/terrain';

const house = (id: string, x: number, y: number, extra: Partial<Building> = {}): Building => ({
    id,
    x,
    y,
    w: 20,
    h: 20,
    r: 0,
    shape: 'rect',
    roof: 'roof-slate',
    ...extra,
});

const open = (): BuildingBlockers => ({ masks: createMaskSet(200, 200, 1), waterIdx: [], roads: [] });

describe('collides', () => {
    it('is false on open ground', () => {
        expect(collides(house('a', 50, 50), [house('b', 120, 120)], open())).toBe(false);
    });

    it('detects overlap with another building but ignores itself', () => {
        expect(collides(house('a', 50, 50), [house('b', 60, 55)], open())).toBe(true);
        expect(collides(house('a', 50, 50), [house('a', 50, 50)], open())).toBe(false);
    });

    it('rejects touching edges except for wall towers', () => {
        expect(collides(house('a', 50, 50), [house('b', 70, 50)], open())).toBe(true);
        expect(
            collides(
                house('a', 50, 50, { kind: 'wall-tower' }),
                [house('b', 70, 50, { kind: 'wall-tower' })],
                open()
            )
        ).toBe(false);
        expect(
            collides(
                house('a', 50, 50, { kind: 'wall-tower' }),
                [house('b', 60, 50, { kind: 'wall-tower' })],
                open()
            )
        ).toBe(true);
    });

    it('detects roads crossing or hugging the footprint', () => {
        const blockers = {
            ...open(),
            roads: [{ kind: 'road' as const, pts: [[0, 50], [200, 50]] as [number, number][], w: 10 }],
        };

        expect(collides(house('a', 100, 50), [], blockers)).toBe(true);
        expect(collides(house('a', 100, 64), [], blockers)).toBe(true);
        expect(collides(house('a', 100, 66), [], blockers)).toBe(false);
    });

    it('detects water under any part of the footprint', () => {
        const masks = createMaskSet(200, 200, 1);

        for (let y = 0; y < 200; y++) for (let x = 100; x < 200; x++) masks.data[0][(y * 200 + x) * 4 + 2] = 255;

        const blockers = { masks, waterIdx: [2], roads: [] };

        expect(collides(house('a', 50, 50), [], blockers)).toBe(false);
        expect(collides(house('a', 95, 50), [], blockers)).toBe(true);
        expect(collides(house('a', 150, 50), [], blockers)).toBe(true);
    });
});
