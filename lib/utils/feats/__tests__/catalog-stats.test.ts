import { describe, expect, it } from 'vitest';

import { featCatalogStats } from '@/lib/utils/feats/catalog-stats';

describe('featCatalogStats', () => {
    it('counts feats, distinct types and repeatable feats', () => {
        expect(
            featCatalogStats([
                { type: 'origin', repeatable: false },
                { type: 'origin', repeatable: true },
                { type: 'general', repeatable: true },
            ])
        ).toEqual({ feats: 3, types: 2, repeatable: 2 });
    });

    it('handles an empty list', () => {
        expect(featCatalogStats([])).toEqual({
            feats: 0,
            types: 0,
            repeatable: 0,
        });
    });
});
