import { describe, expect, it } from 'vitest';

import { riverCrossings, wallRuns, wallTowers } from '@/lib/utils/canvas/terrain/settlement/fortif';
import { generateSettlement } from '@/lib/utils/terrain/generate/settlement';
import { coastFns } from '@/lib/utils/terrain/settlement/scene';

const town = (over: { coast?: boolean; river?: boolean; kind?: 'town' | 'city' } = {}) =>
    generateSettlement({ seedKey: 'alpha', kind: over.kind ?? 'town', w: 1400, h: 1000, wall: true, river: over.river ?? false, coast: over.coast ?? false }).settlement;

describe('wallRuns', () => {
    it('returns one closed run without a coast', () => {
        const s = town();

        const runs = wallRuns(s);

        expect(runs).toHaveLength(1);
        expect(runs[0]).toHaveLength(s.wallPoly!.length + 1);
        expect(runs[0][0]).toEqual(runs[0][runs[0].length - 1]);
    });

    it('keeps every run point out of the sea', () => {
        const s = town({ coast: true });

        const cf = coastFns(s)!;

        for (const run of wallRuns(s)) {
            for (const q of run) {
                const [u, v] = cf.toLocal(q[0], q[1]);

                expect(v).toBeGreaterThanOrEqual(cf.coastV(u) + 4);
            }
        }
    });

    it('returns nothing when the wall is off', () => {
        const s = town();

        expect(wallRuns({ ...s, opts: { ...s.opts, wall: false } })).toEqual([]);
    });
});

describe('wallTowers', () => {
    it('puts two r=11 towers beside every gate', () => {
        const s = town({ kind: 'city' });

        const flank = wallTowers(s).filter((t) => t.r === 11);

        expect(flank).toHaveLength(s.gates.length * 2);

        for (const g of s.gates) expect(flank.filter((t) => Math.hypot(t.x - g.x, t.y - g.y) < 17.5)).toHaveLength(2);
    });

    it('adds a pair at each river crossing', () => {
        const s = town({ river: true });

        const n = riverCrossings(s).length;

        expect(n).toBeGreaterThan(0);
        expect(wallTowers(s).filter((t) => t.cone && t.roof === 'slate' && t.r === 9.5).length).toBeGreaterThanOrEqual(n * 2);
    });

    it('skips wall vertices next to a gate', () => {
        const s = town();

        const wp = s.wallPoly!;

        const towers = wallTowers(s).filter((t) => t.r === 9.5);

        for (const g of s.gateIdx) {
            for (let i = 0; i < wp.length; i++) {
                const d = Math.min((g - i + wp.length) % wp.length, (i - g + wp.length) % wp.length);

                if (d < 1.5) expect(towers.some((t) => t.x === wp[i][0] && t.y === wp[i][1])).toBe(false);
            }
        }
    });

    it('has no towers without a wall', () => {
        const s = town();

        expect(wallTowers({ ...s, opts: { ...s.opts, wall: false } })).toEqual([]);
    });
});
