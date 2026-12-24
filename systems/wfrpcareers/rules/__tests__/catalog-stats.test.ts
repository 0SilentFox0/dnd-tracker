import { describe, expect, it } from 'vitest';

import { careerCatalogStats } from '@/systems/wfrp/rules/careers/catalog-stats';
import type { CareerData } from '@/systems/wfrp/rules/careers/types';

const career = (cls: string | null, tiers: number) =>
    ({
        id: 'x',
        name: 'n',
        icon: null,
        class: cls,
        tiers: Array.from({ length: tiers }, () => ({})),
    }) as unknown as CareerData;

describe('careerCatalogStats', () => {
    it('is all zeros for an empty list', () => {
        expect(careerCatalogStats([])).toEqual({
            careers: 0,
            tiers: 0,
            classes: 0,
        });
    });

    it('sums tiers and counts distinct non-empty classes', () => {
        expect(
            careerCatalogStats([
                career('Warriors', 4),
                career('Warriors', 4),
                career('Rogues', 3),
                career(null, 4),
            ])
        ).toEqual({ careers: 4, tiers: 15, classes: 2 });
    });
});
