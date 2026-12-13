import { describe, expect, it } from 'vitest';

import { spellGroupCatalogStats } from '../group-catalog-stats';

describe('spellGroupCatalogStats', () => {
    it('counts groups, icons and colours', () => {
        expect(
            spellGroupCatalogStats([
                { color: '#fff', icon: 'moon' },
                { color: null, icon: 'sun' },
                { color: null, icon: null },
            ])
        ).toEqual({ groups: 3, withIcon: 2, colored: 1 });
    });
});
