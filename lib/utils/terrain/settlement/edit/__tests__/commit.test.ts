import { describe, expect, it } from 'vitest';

import { alpha, OPT } from '@/lib/utils/terrain/settlement/edit/__tests__/fixtures';
import { makeBundle, roadBundle } from '@/lib/utils/terrain/settlement/edit/bundle';
import { commitBundle } from '@/lib/utils/terrain/settlement/edit/commit';
import { emptyBundle } from '@/lib/utils/terrain/settlement/edit/footprints';

describe('commitBundle', () => {
    const s = alpha();

    it('does not mutate and keeps unchanged collections by reference', () => {
        const before = JSON.stringify(s);

        const add = makeBundle(s, 'well', 250, 250, OPT, { seed: 1 })!;

        const next = commitBundle(s, add);

        expect(JSON.stringify(s)).toBe(before);
        expect(next).not.toBe(s);
        expect(next.roads).toBe(s.roads);
        expect(next.houses).toBe(s.houses);
        expect(next.decor).toHaveLength(s.decor.length + 1);
    });

    it('assigns ids from nextId, one group id, u=1', () => {
        const add = makeBundle(s, 'farm', 300, 300, OPT, { seed: 5 })!;

        const n = add.houses.length + add.uyards.length + add.decor.length;

        const next = commitBundle(s, add);

        expect(next.nextId).toBe(s.nextId + n);

        const added = [...next.houses.slice(s.houses.length), ...next.uyards.slice(s.uyards.length), ...next.decor.slice(s.decor.length)];

        expect(new Set(added.map((i) => i.id)).size).toBe(n);
        expect(new Set(added.map((i) => i.g)).size).toBe(1);
        expect(added.every((i) => i.u === 1 && i.id >= s.nextId)).toBe(true);
    });

    it('an empty bundle returns the same settlement', () => {
        expect(commitBundle(s, emptyBundle())).toBe(s);
    });

    it('removes trees under a new house', () => {
        const t = s.trees[0];

        const withTree = { ...s, trees: [t] };

        const add = makeBundle(withTree, 'hs', t.x, t.y, { ...OPT, yards: false }, { seed: 2 })!;

        expect(commitBundle(withTree, add).trees).toHaveLength(0);
    });

    it('a road across the river commits its bridge', () => {
        const m = s.river!.pts[Math.floor(s.river!.pts.length / 2)];

        const add = roadBundle(s, [[m[0] - 120, m[1]], [m[0] + 120, m[1]]], 'dirt');

        const next = commitBundle(s, add);

        expect(next.bridges.length).toBeGreaterThan(s.bridges.length);
        expect(next.roads).toHaveLength(s.roads.length + 1);
    });
});
