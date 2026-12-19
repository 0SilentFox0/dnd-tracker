import { describe, expect, it } from 'vitest';

import { generateSettlementRaw } from '@/lib/utils/terrain/generate/settlement';
import golden from '@/lib/utils/terrain/generate/settlement/__tests__/fixtures/proto-golden.json';
import type { SettlementKind } from '@/types/terrain';

interface Case {
    key: string;
    counts: Record<string, number>;
    houses: { x: number; y: number; w: number; h: number; a: number; kind: string; rk: string; wings: number }[];
    roadsHead: { w: number; kind: string; n: number; first: number[]; last: number[] } | null;
    sums: { hx: number; tx: number; fx: number };
    name: { prefix: number; suffix: number };
    biome: string;
    river: { n: number; w: number } | null;
    coastSide: number | null;
}

const r6 = (v: number) => Math.round(v * 1e6) / 1e6;

const sum = <T>(a: T[], f: (x: T) => number) => r6(a.reduce((s, x) => s + f(x), 0));

function parse(key: string) {
    const [seedKey, type, size, wall, river, coast] = key.split('|');

    const [w, h] = size.split('x').map(Number);

    return {
        seedKey,
        kind: type as SettlementKind,
        w,
        h,
        wall: wall === 'wall1',
        river: river === 'river1',
        coast: coast === 'coast1',
    };
}

describe('settlement generator vs prototype', () => {
    for (const c of golden as Case[]) {
        const o = parse(c.key);

        const run = o.kind === 'village' ? it : it.todo;

        run(c.key, () => {
            const M = generateSettlementRaw(o);

            for (const [k, n] of Object.entries(c.counts)) {
                expect(M[k as keyof typeof M], k).toHaveLength(n);
            }

            c.houses.forEach((b, i) => {
                const h = M.houses[i];

                expect([h.kind, h.rk, h.wings.length]).toEqual([b.kind, b.rk, b.wings]);

                for (const k of ['x', 'y', 'w', 'h', 'a'] as const) expect(h[k]).toBeCloseTo(b[k], 5);
            });

            if (c.roadsHead) {
                const r = M.roads[0];

                expect([r.w, r.kind, r.pts.length]).toEqual([c.roadsHead.w, c.roadsHead.kind, c.roadsHead.n]);
                expect(r.pts[0][0]).toBeCloseTo(c.roadsHead.first[0], 5);
                expect(r.pts[r.pts.length - 1][1]).toBeCloseTo(c.roadsHead.last[1], 5);
            }

            expect(sum(M.houses, (b) => b.x)).toBeCloseTo(c.sums.hx, 4);
            expect(sum(M.trees, (t) => t.x)).toBeCloseTo(c.sums.tx, 4);
            expect(sum(M.fields, (f) => f.poly[0][0])).toBeCloseTo(c.sums.fx, 4);
            expect(M.nameParts).toEqual(c.name);
            expect(M.biome).toBe(c.biome);
            expect(M.river ? { n: M.river.pts.length, w: M.river.w } : null).toEqual(c.river);
            expect(M.coast ? M.coast.side : null).toBe(c.coastSide);
        });
    }
});
