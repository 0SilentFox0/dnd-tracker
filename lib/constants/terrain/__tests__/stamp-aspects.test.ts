import path from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import { STAMP_ASPECT } from '@/lib/constants/terrain/stamp-aspects';

describe('STAMP_ASPECT', () => {
    it('matches the real sprite sizes', async () => {
        for (const [key, aspect] of Object.entries(STAMP_ASPECT)) {
            const { width, height } = await sharp(
                path.join(process.cwd(), 'public/assets/terrain/stamps/color', `${key}.webp`)
            ).metadata();

            expect(Math.abs(aspect - (width ?? 1) / (height ?? 1))).toBeLessThan(0.01);
        }
    });
});
