import { describe, expect, it } from 'vitest';

import { bakeCellPx, bakePixelSize } from '@/lib/utils/battle/map-art/bake-size';
import { bakeSteps } from '@/lib/utils/terrain/bake-size';

describe('bakeSteps', () => {
    it('keeps aspect and caps the longest edge at 4096', () => {
        const steps = bakeSteps('world', { w: 8000, h: 2000 });

        expect(steps[0]).toEqual({ w: 4096, h: 1024 });
        expect(steps.map((s) => s.w)).toEqual([4096, 3072, 2048]);
    });

    it('caps at 16 Mpx', () => {
        const [first] = bakeSteps('location', { w: 4096, h: 4096 });

        expect(first.w).toBeLessThanOrEqual(4000);
        expect(first.h).toBeLessThanOrEqual(4000);
        expect(first.w * first.h).toBeLessThanOrEqual(16_000_000);
    });

    it('strictly decreases', () => {
        for (const size of [
            { w: 1024, h: 768 },
            { w: 4096, h: 4096 },
            { w: 8000, h: 2000 },
        ]) {
            const steps = bakeSteps('world', size);

            steps.slice(1).forEach((s, i) => {
                expect(s.w).toBeLessThan(steps[i].w);
            });
        }
    });

    it('matches battle bake-size for the first step', () => {
        const map = { cols: 40, rows: 30, gridType: 'square' as const };

        const { width, height } = bakePixelSize(map, bakeCellPx(map));

        const steps = bakeSteps('battle', { w: 640, h: 480 }, { cols: 40, rows: 30 });

        expect(steps[0]).toEqual({ w: width, h: height });
        expect(steps.length).toBeGreaterThan(1);
        steps.slice(1).forEach((s, i) => expect(s.w).toBeLessThan(steps[i].w));
    });
});
