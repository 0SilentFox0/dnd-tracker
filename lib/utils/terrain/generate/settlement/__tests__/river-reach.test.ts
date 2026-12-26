import { describe, expect, it } from 'vitest';

import { createReach } from '@/lib/utils/terrain/generate/settlement/river-reach';
import { distPoly } from '@/lib/utils/terrain/settlement/geometry';
import { mulberry32 } from '@/lib/utils/terrain/settlement/rng';
import type { Pt } from '@/types/maps/terrain';

describe('createReach', () => {
    it.each([2, 9, 10, 61])('answers as the full distance does on a line of %i points', (n) => {
        const R = mulberry32(n);

        const line = Array.from({ length: n }, (_, i): Pt => [i * 12 + R() * 9, 200 + Math.sin(i / 4) * 90]);

        const near = createReach(line);

        for (let i = 0; i < 2000; i++) {
            const [x, y, limit] = [R() * 900 - 80, R() * 420 - 20, R() * 90];

            expect(near(x, y, limit)).toBe(distPoly(line, x, y) < limit);
        }
    });
});
