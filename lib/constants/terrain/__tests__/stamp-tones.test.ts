import { describe, expect, it } from 'vitest';

import { STAMP_TONES, STAMP_TONES_PRINT } from '@/lib/constants/terrain/stamp-tones';
import { stampVariants } from '@/lib/constants/terrain/stamps';
import { printOfStampPictures } from '@/scripts/terrain/record-stamp-tones';
import type { TerrainStyle } from '@/types/maps/terrain';

describe('STAMP_TONES', () => {
    it('was recorded from the pictures as they are now (else: pnpm terrain:tones)', () => {
        expect(printOfStampPictures()).toBe(STAMP_TONES_PRINT);
    });

    it('has one mark for each picture', () => {
        for (const [key, marks] of Object.entries(STAMP_TONES)) {
            const [style, cat] = key.split('/') as [TerrainStyle, string];

            expect(marks, key).toMatch(new RegExp(`^[gw]{${stampVariants(style, cat).length}}$`));
        }
    });
});
