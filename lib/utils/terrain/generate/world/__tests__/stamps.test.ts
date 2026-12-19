import { describe, expect, it } from 'vitest';

import { STAMP_CATALOG } from '@/lib/constants/terrain/stamps';
import { generateWorld } from '@/lib/utils/terrain/generate/world';
import { WORLD_STAMP_TYPES } from '@/lib/utils/terrain/generate/world/stamps';

const size = { w: 800, h: 500 };

describe('world generator stamps from the real catalog', () => {
    it('places only volcano stamps (settlements off) of catalog types with valid variants and respects the footprint gap', () => {
        for (const style of ['color', 'ink'] as const) {
            const { stamps } = generateWorld({ seed: 11, size, style, extra: { settlements: false } }).scene;

            expect(stamps.length).toBeLessThanOrEqual(1500);

            for (const s of stamps) {
                expect(WORLD_STAMP_TYPES as readonly string[]).toContain(s.t);
                expect(s.v).toBeLessThan(STAMP_CATALOG[style][s.t].variants.length);
            }

            const gap = 0.6 * Math.min(...Object.values(STAMP_CATALOG[style]).map((c) => c.footprint)) * size.w * 0.99;

            for (let i = 0; i < stamps.length; i++) {
                for (let j = i + 1; j < stamps.length; j++) {
                    const d = Math.hypot(stamps[i].x - stamps[j].x, stamps[i].y - stamps[j].y);

                    if (d < gap) throw new Error(`stamps ${i}/${j} closer than ${gap}`);
                }
            }
        }
    });

    it('keeps the footprint gap between all stamps with settlements on', () => {
        const { stamps } = generateWorld({ seed: 11, size, style: 'color' }).scene;

        const gap = 0.6 * Math.min(...Object.values(STAMP_CATALOG.color).map((c) => c.footprint)) * size.w * 0.99;

        for (let i = 0; i < stamps.length; i++) {
            for (let j = i + 1; j < stamps.length; j++) {
                const d = Math.hypot(stamps[i].x - stamps[j].x, stamps[i].y - stamps[j].y);

                if (d < gap) throw new Error(`stamps ${i}/${j} closer than ${gap}`);
            }
        }
    });
});
