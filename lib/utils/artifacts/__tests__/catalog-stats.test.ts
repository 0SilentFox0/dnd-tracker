import { describe, expect, it } from 'vitest';

import { artifactCatalogStats } from '@/lib/utils/artifacts/catalog-stats';

describe('artifactCatalogStats', () => {
    it('counts artifacts, distinct slots and passes the set count through', () => {
        expect(
            artifactCatalogStats(
                [{ slot: 'ring' }, { slot: 'ring' }, { slot: 'helmet' }],
                4
            )
        ).toEqual({ artifacts: 3, sets: 4, slots: 2 });
    });
});
