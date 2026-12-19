import { describe, expect, it } from 'vitest';

import { alpha, bare, OPT } from '@/lib/utils/terrain/settlement/edit/__tests__/fixtures';
import { clusterTick, dockFree, roadBundle, wallBundle } from '@/lib/utils/terrain/settlement/edit/bundle';
import { commitBundle } from '@/lib/utils/terrain/settlement/edit/commit';
import { validate } from '@/lib/utils/terrain/settlement/edit/validate';
import { mulberry32 } from '@/lib/utils/terrain/settlement/rng';

describe('line and cluster bundles', () => {
    const s = alpha();

    it('wallBundle adds a run and towers every ~70 su', () => {
        const b = wallBundle(s, [100, 100], [380, 100]);

        expect(b.uwalls).toHaveLength(1);
        expect(b.utowers).toHaveLength(5);
    });

    it('roadBundle across the river adds a bridge', () => {
        const m = s.river!.pts[Math.floor(s.river!.pts.length / 2)];

        const raw: [number, number][] = [
            [m[0] - 120, m[1]],
            [m[0], m[1]],
            [m[0] + 120, m[1]],
        ];

        const b = roadBundle(s, raw, 'street');

        expect(b.roads[0].w).toBe(15);
        expect(b.bridges.length).toBeGreaterThan(0);
    });

    it('dockFree places a boat on deep water', () => {
        const m = s.river!.pts[Math.floor(s.river!.pts.length / 2)];

        const b = dockFree(s, [m[0], m[1] - 40], [m[0], m[1]], mulberry32(1));

        expect(b.docks).toHaveLength(1);
    });

    it('clusterTick returns only valid, mutually compatible bundles', () => {
        const b0 = bare(s);

        const out = clusterTick(b0, 'mix', { x: 700, y: 500 }, { ...OPT, rad: 120 }, 0, mulberry32(7));

        expect(out.length).toBeGreaterThan(0);

        let cur = b0;

        for (const b of out) {
            expect(validate(cur, b)).toBeNull();

            cur = commitBundle(cur, b);
        }
    });
});
