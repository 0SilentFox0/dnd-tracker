import { describe, expect, it } from 'vitest';

import { cellCoverage, dominantMaterial } from '@/lib/utils/terrain/mask/coverage';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';

function fillCell(set: ReturnType<typeof createMaskSet>, m: number, pixels: number) {
    const ch = m & 3;

    for (let i = 0; i < pixels; i++) {
        set.data[m >> 2][i * 4 + ch] = 255;
    }
}

describe('cellCoverage / dominantMaterial', () => {
    it('empty mask set is null everywhere', () => {
        const set = createMaskSet(16, 16, 0);

        const cov = cellCoverage(set, 0, 1, 1, 16);

        expect(dominantMaterial(cov, 0, 0)).toBeNull();

        const cov2 = cellCoverage(set, 2, 1, 1, 16);

        expect(dominantMaterial(cov2, 0, 2)).toBeNull();
    });

    it('exactly 50% is null, 51% wins', () => {
        const half = createMaskSet(16, 16, 1);

        fillCell(half, 0, 128);
        expect(dominantMaterial(cellCoverage(half, 1, 1, 1, 16), 0, 1)).toBeNull();

        const more = createMaskSet(16, 16, 1);

        fillCell(more, 0, 131);
        expect(dominantMaterial(cellCoverage(more, 1, 1, 1, 16), 0, 1)).toBe(0);
    });

    it('overlapping materials resolve to the top by z', () => {
        const set = createMaskSet(16, 16, 5);

        fillCell(set, 1, 154);
        fillCell(set, 4, 154);
        expect(dominantMaterial(cellCoverage(set, 5, 1, 1, 16), 0, 5)).toBe(4);
    });

    it('averages per cell', () => {
        const set = createMaskSet(32, 16, 1);

        for (let y = 0; y < 16; y++) {
            for (let x = 16; x < 32; x++) {
                set.data[0][(y * 32 + x) * 4] = 255;
            }
        }

        const cov = cellCoverage(set, 1, 2, 1, 16);

        expect(cov[0]).toBe(0);
        expect(cov[1]).toBe(1);
    });
});
