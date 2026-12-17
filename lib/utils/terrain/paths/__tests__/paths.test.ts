import { describe, expect, it } from 'vitest';

import { addLabel } from '@/lib/utils/terrain/labels';
import { createMaskSet, readCoverage } from '@/lib/utils/terrain/mask/layers';
import { rasterizePath } from '@/lib/utils/terrain/paths/rasterize';
import { catmullRom, type Pt } from '@/lib/utils/terrain/paths/spline';

describe('catmullRom', () => {
    it('passes through every control point', () => {
        const pts: Pt[] = [[0, 0], [10, 5], [20, -5], [30, 0]];

        const out = catmullRom(pts, 6);

        for (const p of pts) {
            expect(out.some((q) => q[0] === p[0] && q[1] === p[1])).toBe(true);
        }
    });

    it('returns the points for degenerate input', () => {
        expect(catmullRom([[1, 2]], 4)).toEqual([[1, 2]]);
    });
});

describe('rasterizePath', () => {
    const widthAt = (set: ReturnType<typeof createMaskSet>, x: number) => {
        let n = 0;

        for (let y = 0; y < set.h; y++) if (readCoverage(set, 0, x, y) > 0) n++;

        return n;
    };

    it('taper makes the mouth wider than the source', () => {
        const set = createMaskSet(120, 40, 1);

        rasterizePath(set, 0, { pts: [[5, 20], [60, 20], [115, 20]], w: 16 }, { taper: true });

        expect(widthAt(set, 110)).toBeGreaterThan(widthAt(set, 10));
    });

    it('without taper the width is constant', () => {
        const set = createMaskSet(120, 40, 1);

        rasterizePath(set, 0, { pts: [[5, 20], [115, 20]], w: 10 });

        expect(widthAt(set, 20)).toBe(widthAt(set, 100));
    });

    it('clips paths outside the canvas', () => {
        const set = createMaskSet(50, 50, 1);

        const rect = rasterizePath(set, 0, { pts: [[-100, -100], [-50, -80]], w: 10 });

        expect(rect).toBeNull();

        const partial = rasterizePath(set, 0, { pts: [[-20, 25], [70, 25]], w: 8 });

        expect(partial).not.toBeNull();
        expect(partial?.x0).toBeGreaterThanOrEqual(0);
        expect(partial?.x1).toBeLessThanOrEqual(50);
    });
});

describe('addLabel', () => {
    it('skips empty text', () => {
        expect(addLabel([], '   ', 1, 2)).toEqual([]);
    });

    it('adds a trimmed label', () => {
        expect(addLabel([], ' Town ', 1, 2, 30)).toEqual([{ text: 'Town', x: 1, y: 2, size: 30 }]);
    });
});
