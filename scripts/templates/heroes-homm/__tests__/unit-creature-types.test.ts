import { describe, expect, it } from 'vitest';

import {
    HEROES,
    packAbilities,
} from '@/lib/utils/templates/__tests__/fixtures/heroes-pack';

const TYPE_BY_ABILITY: Record<string, string> = {
    'unit-undead': 'undead',
    'unit-construct': 'construct',
    'unit-elemental': 'elemental',
};

const units = HEROES.rows('units').map(({ slug, statblock }) => ({
    slug,
    type: (statblock as { creatureType?: string } | undefined)?.creatureType,
}));

describe('HoMM unit creature types', () => {
    it.each([
        ['undead', 22],
        ['construct', 6],
        ['elemental', 5],
    ])('%s: %i units', (type, count) =>
        expect(units.filter((u) => u.type === type)).toHaveLength(count)
    );

    it('the statblock type is the one of the marker ability', () => {
        for (const { slug, type } of units)
            expect(type, slug).toBe(
                packAbilities('units', slug)
                    .map(({ id }) => TYPE_BY_ABILITY[id])
                    .find(Boolean)
            );
    });
});
