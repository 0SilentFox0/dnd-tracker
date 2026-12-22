import { describe, expect, it } from 'vitest';

import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { snapshotTiles } from '@/lib/utils/terrain/mask/tiles';

describe('snapshotTiles skip', () => {
    it('does not read tiles the caller already holds', () => {
        const set = createMaskSet(200, 100, 2);

        const rect = { x0: 10, y0: 10, x1: 130, y1: 20 };

        const all = snapshotTiles(set, rect);

        const rest = snapshotTiles(set, rect, undefined, (mask, tx) => mask === 0 || tx === 0);

        expect(all).toHaveLength(6);
        expect(rest.map((e) => [e.mask, e.tx, e.ty])).toEqual([
            [1, 1, 0],
            [1, 2, 0],
        ]);
    });
});
