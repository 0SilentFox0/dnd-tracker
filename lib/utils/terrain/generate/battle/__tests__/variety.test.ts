import { describe, expect, it } from 'vitest';

import { randomBattleParams } from '../params';
import { distance, make, metricsOf } from './helpers';

describe('battle generator variety', () => {
    it('draws params inside the documented ranges', () => {
        for (let seed = 1; seed <= 50; seed++) {
            const { gen } = randomBattleParams(seed, 'forest');

            const v = gen.variety!;

            expect(v.octaves).toBeGreaterThanOrEqual(2);
            expect(v.octaves).toBeLessThanOrEqual(6);
            expect(v.stampFactor).toBeGreaterThanOrEqual(0.4);
            expect(v.stampFactor).toBeLessThanOrEqual(1.8);
            expect(v.shares.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
        }
    });

    it('20 seeds of one biome are at least 95% pairwise different by metrics', () => {
        const all = Array.from({ length: 20 }, (_, i) => metricsOf(make(i + 1)));

        let pairs = 0;

        let different = 0;

        for (let i = 0; i < all.length; i++)
            for (let j = i + 1; j < all.length; j++) {
                pairs++;

                if (distance(all[i], all[j]) >= 0.15) different++;
            }

        expect(different / pairs).toBeGreaterThanOrEqual(0.95);
    }, 60_000);

    it('region edges are noisy, not square cell blobs', () => {
        const { scene, masks } = make(7);

        const w = masks.w;

        const lenAt = (mask: Uint8ClampedArray, ch: number) => {
            let partial = 0;

            for (let i = 0; i < mask.length; i += 4) if (mask[i + ch] > 10 && mask[i + ch] < 245) partial++;

            return partial;
        };

        expect(scene.materials.length).toBeGreaterThan(0);
        expect(lenAt(masks.data[0], 0)).toBeGreaterThan(w);

        let straightCells = 0;

        let total = 0;

        const mask = masks.data[0];

        for (let cy = 0; cy < masks.h / 16; cy++)
            for (let cx = 0; cx < w / 16; cx++) {
                let sum = 0;

                for (let y = cy * 16; y < cy * 16 + 16; y++)
                    for (let x = cx * 16; x < cx * 16 + 16; x++) sum += mask[(y * w + x) * 4] > 127 ? 1 : 0;

                if (sum > 0 && sum < 256) {
                    total++;

                    if (sum === 128 || sum === 64 || sum === 192) straightCells++;
                }
            }

        expect(total).toBeGreaterThan(0);
        expect(straightCells / total).toBeLessThan(0.2);
    });
});
