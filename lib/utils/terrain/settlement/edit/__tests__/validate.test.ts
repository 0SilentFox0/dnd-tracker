import { describe, expect, it } from 'vitest';

import { alpha, bare, walledTown } from '@/lib/utils/terrain/settlement/edit/__tests__/fixtures';
import { type Bundle, emptyBundle } from '@/lib/utils/terrain/settlement/edit/footprints';
import { validate } from '@/lib/utils/terrain/settlement/edit/validate';
import { centroid } from '@/lib/utils/terrain/settlement/geometry';
import type { Settlement } from '@/types/maps/terrain';

const houseAt = (s: Settlement, x: number, y: number): Bundle => {
    const b = emptyBundle();

    const src = s.houses.find((h) => h.kind === 'house' && !h.wings.length)!;

    b.houses.push({ ...src, id: -1, x, y, a: 0, wings: [], parts: undefined, post: undefined });

    return b;
};

const treeAt = (x: number, y: number): Bundle => {
    const b = emptyBundle();

    b.trees.push({ id: -1, x, y, r: 8, sp: 'oak', j: 0.5 });

    return b;
};

describe('validate', () => {
    const s = alpha();

    it('rejects a house on a road', () => {
        const r = s.roads.find((q) => q.kind === 'street' || q.w > 8)!;

        const p = r.pts[Math.floor(r.pts.length / 2)];

        expect(validate(bare(s), houseAt(s, p[0], p[1]))).toBe('road');
    });

    it('rejects a house on the river', () => {
        const p = s.river!.pts[Math.floor(s.river!.pts.length / 2)];

        expect(validate(s, houseAt(s, p[0], p[1]))).toBe('water');
    });

    it('rejects a house in a field', () => {
        const fl = s.fields[0];

        const c = centroid(fl.poly);

        expect(validate(s, houseAt(s, c[0], c[1]))).toBe('field');
    });

    it('rejects a house over an existing building', () => {
        const h = s.houses[0];

        expect(validate(s, houseAt(s, h.x, h.y))).toBe('occupied');
    });

    it('rejects a house near the map edge', () => {
        expect(validate(s, houseAt(s, 3, 500))).toBe('edge');
    });

    it('rejects a house against the town wall', () => {
        const t = walledTown();

        const wp = t.wallPoly!;

        const reasons = new Set<string | null>();

        for (let i = 0; i < wp.length; i++) {
            const a = wp[i];

            const b = wp[(i + 1) % wp.length];

            reasons.add(validate(t, houseAt(t, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)));
        }

        expect(reasons.has('wall')).toBe(true);
    });

    it('rejects a tree on a tree', () => {
        const t = s.trees[0];

        expect(validate(bare(s), treeAt(t.x, t.y))).toBe('tree');
    });

    it('accepts a house on free grass', () => {
        let ok = 0;

        for (let x = 60; x < s.w - 60 && !ok; x += 40) for (let y = 60; y < s.h - 60 && !ok; y += 40) if (validate(s, houseAt(s, x, y)) === null) ok++;

        expect(ok).toBe(1);
    });
});
