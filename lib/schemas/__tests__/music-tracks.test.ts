import { describe, expect, it } from 'vitest';

import { updateTrackSchema } from '@/lib/schemas/campaign/music';

describe('updateTrackSchema', () => {
    it('accepts category (nullable, trimmed) and isFavorite alone', () => {
        expect(updateTrackSchema.parse({ category: ' Mood ' })).toEqual({
            category: 'Mood',
        });
        expect(updateTrackSchema.parse({ category: null })).toEqual({
            category: null,
        });
        expect(updateTrackSchema.parse({ isFavorite: true })).toEqual({
            isFavorite: true,
        });
    });

    it('rejects an empty patch and an over-long category', () => {
        expect(updateTrackSchema.safeParse({}).success).toBe(false);
        expect(
            updateTrackSchema.safeParse({ category: 'x'.repeat(41) }).success
        ).toBe(false);
    });
});
