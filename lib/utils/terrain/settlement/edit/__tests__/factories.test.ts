import { describe, expect, it } from 'vitest';

import { alpha, bare, dry, OPT } from '@/lib/utils/terrain/settlement/edit/__tests__/fixtures';
import { makeBundle } from '@/lib/utils/terrain/settlement/edit/bundle';
import { roadDist, shoreOf, waterD } from '@/lib/utils/terrain/settlement/edit/queries';
import { validate } from '@/lib/utils/terrain/settlement/edit/validate';

describe('factories via makeBundle', () => {
    const s = alpha();

    const river = s.river!.pts[Math.floor(s.river!.pts.length / 2)];

    it('watermill and dock need water nearby', () => {
        expect(makeBundle(dry(s), 'watermill', 600, 500, OPT, { seed: 1 })).toBeNull();
        expect(makeBundle(dry(s), 'dock', 600, 500, OPT, { seed: 1 })).toBeNull();
    });

    it('watermill by the river puts the wheel on the water', () => {
        const b = makeBundle(s, 'watermill', river[0] + 30, river[1], OPT, { seed: 3 });

        expect(b).not.toBeNull();
        expect(b!.houses).toHaveLength(1);
        expect(b!.decor[0].t).toBe('wheel');
        expect(waterD(s, b!.decor[0].x, b!.decor[0].y)).toBeLessThan(0);
        expect(shoreOf(s, river[0], river[1])).not.toBeNull();
    });

    it('dock by the river has a pier', () => {
        const b = makeBundle(s, 'dock', river[0] + 30, river[1], OPT, { seed: 3 });

        expect(b!.docks).toHaveLength(1);
    });

    it('farm: yard 74x56, three buildings, hay', () => {
        const b = makeBundle(s, 'farm', 300, 300, { ...OPT, size: 1.2 }, { seed: 5 })!;

        expect(b.uyards[0].w).toBeCloseTo(74 * 1.2);
        expect(b.uyards[0].h).toBeCloseTo(56 * 1.2);
        expect(b.houses).toHaveLength(3);
        expect(b.decor.map((d) => d.t)).toEqual(['hay']);
    });

    it('castle: bailey, closed 5-point wall, 4 corner + 2 gate towers, keep', () => {
        const b = makeBundle(s, 'castle', 700, 500, OPT, { seed: 2 })!;

        expect(b.ubaileys).toHaveLength(1);
        expect(b.uwalls[0].run).toHaveLength(5);
        expect(b.uwalls[0].run[0]).toEqual(b.uwalls[0].run[4]);
        expect(b.utowers).toHaveLength(6);
        expect(b.houses.some((h) => h.kind === 'keep')).toBe(true);
        expect(b.ugates).toHaveLength(1);
    });

    it('is deterministic per seed', () => {
        const a = makeBundle(s, 'tavern', 400, 400, OPT, { seed: 11 });

        const b = makeBundle(s, 'tavern', 400, 400, OPT, { seed: 11 });

        const c = makeBundle(s, 'tavern', 400, 400, OPT, { seed: 12 });

        expect(a).toEqual(b);
        expect(a).not.toEqual(c);
    });

    it('snap puts a house beside the road, not on it', () => {
        const b0 = bare(s);

        let valid = 0;

        for (const r of b0.roads.filter((q) => q.pts.length > 3).slice(0, 8)) {
            const p = r.pts[Math.floor(r.pts.length / 2)];

            const b = makeBundle(b0, 'hs', p[0] + 6, p[1] + 6, OPT, { seed: 4 })!;

            expect(roadDist(b0, b.houses[0].x, b.houses[0].y)).toBeGreaterThan(0);

            if (validate(b0, b) === null) valid++;
        }

        expect(valid).toBeGreaterThan(0);
    });

    it('line tools have no bundle', () => {
        expect(makeBundle(s, 'wall', 100, 100, OPT, { seed: 1 })).toBeNull();
        expect(makeBundle(s, 'road', 100, 100, OPT, { seed: 1 })).toBeNull();
    });
});
