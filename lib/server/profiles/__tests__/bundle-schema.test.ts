import { describe, expect, it } from 'vitest';

import { bundleProfileFactsSchema, bundleProfileLoreSchema } from '../bundle-schema';

const doc = { type: 'doc', content: [] };

describe('bundle profile schemas', () => {
    it('accepts well-formed lore and facts', () => {
        expect(bundleProfileLoreSchema.safeParse(doc).success).toBe(true);
        expect(
            bundleProfileFactsSchema.safeParse({ tags: ['a'], fields: [{ key: 'k', value: 'v' }], text: doc }).success
        ).toBe(true);
    });

    it('rejects shapes that would crash the renderers', () => {
        expect(bundleProfileLoreSchema.safeParse({}).success).toBe(false);
        expect(bundleProfileLoreSchema.safeParse('x').success).toBe(false);
        expect(bundleProfileFactsSchema.safeParse({ tags: 'a', fields: [], text: doc }).success).toBe(false);
    });
});
