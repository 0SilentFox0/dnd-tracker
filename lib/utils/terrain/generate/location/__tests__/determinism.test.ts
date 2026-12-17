import { describe, expect, it } from 'vitest';

import { generateLocation } from '@/lib/utils/terrain/generate/location';

describe('generateLocation determinism', () => {
    it('returns the same scene and masks for the same input', () => {
        const input = { seed: 42, size: { w: 1600, h: 1200 }, style: 'color' as const, kind: 'town' as const };

        const a = generateLocation(input);

        const b = generateLocation(input);

        expect(JSON.stringify(a.scene)).toBe(JSON.stringify(b.scene));
        expect(a.masks.data.every((d, i) => d.every((v, j) => v === b.masks.data[i][j]))).toBe(true);
    });

    it('changes with the seed', () => {
        const mk = (seed: number) =>
            JSON.stringify(generateLocation({ seed, size: { w: 1600, h: 1200 }, style: 'color', kind: 'town' }).scene);

        expect(mk(1)).not.toBe(mk(2));
    });
});
