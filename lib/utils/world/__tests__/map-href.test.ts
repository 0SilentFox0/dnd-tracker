import { describe, expect, it } from 'vitest';

import { mapHref } from '@/lib/utils/world/map-href';

describe('mapHref', () => {
    it('adds the map query', () => {
        expect(mapHref('/campaigns/c1/world', 'm2')).toBe(
            '/campaigns/c1/world?map=m2'
        );
    });

    it('returns the bare path without a map', () => {
        expect(mapHref('/campaigns/c1/world', null)).toBe(
            '/campaigns/c1/world'
        );
    });
});
