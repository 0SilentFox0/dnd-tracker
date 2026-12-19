import { describe, expect, it } from 'vitest';

import { alpha, bare, OPT } from '@/lib/utils/terrain/settlement/edit/__tests__/fixtures';
import { makeBundle } from '@/lib/utils/terrain/settlement/edit/bundle';
import { commitBundle } from '@/lib/utils/terrain/settlement/edit/commit';
import { eraseAt } from '@/lib/utils/terrain/settlement/edit/erase';
import { pip, rectCorners } from '@/lib/utils/terrain/settlement/geometry';

const ALL = { trees: true, roads: false, fields: false };

describe('eraseAt', () => {
    const s = alpha();

    it('erasing one castle part removes the whole group', () => {
        const castle = commitBundle(s, makeBundle(s, 'castle', 700, 500, OPT, { seed: 2 })!);

        const keep = castle.houses.find((h) => h.kind === 'keep')!;

        const { next, hits } = eraseAt(castle, { x: keep.x, y: keep.y }, 5, { ...ALL, trees: false });

        expect(hits).toBeGreaterThan(0);
        expect(next.houses.some((h) => h.g === keep.g && h.u)).toBe(false);
        expect(next.utowers.some((t) => t.g === keep.g)).toBe(false);
        expect(next.uwalls.some((w) => w.g === keep.g)).toBe(false);
        expect(next.ubaileys.some((w) => w.g === keep.g)).toBe(false);
    });

    it('trees:false leaves trees alone', () => {
        const t = s.trees[0];

        const only = { ...bare(s), trees: [t] };

        const r1 = eraseAt(only, { x: t.x, y: t.y }, 3, { ...ALL, trees: false });

        expect(r1.next.trees).toHaveLength(1);

        const r2 = eraseAt(only, { x: t.x, y: t.y }, 3, ALL);

        expect(r2.next.trees).toHaveLength(0);
        expect(r2.hits).toBe(1);
    });

    it('a generated house takes its yard with it', () => {
        const h = s.houses.find((b) => !b.u && s.yards.some((y) => pip(rectCorners(y), b.x, b.y)))!;

        const before = s.yards.length;

        const { next } = eraseAt(s, { x: h.x, y: h.y }, 2, { ...ALL, trees: false });

        expect(next.houses.some((b) => b.id === h.id)).toBe(false);
        expect(next.yards.length).toBeLessThan(before);
    });

    it('no hits returns the same object', () => {
        const { next, hits } = eraseAt(s, { x: -500, y: -500 }, 5, ALL);

        expect(hits).toBe(0);
        expect(next).toBe(s);
    });
});
