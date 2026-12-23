import { describe, expect, it } from 'vitest';

import { UNITS } from '../units';

import units from '@/data/templates/heroes-homm/units.json';
import { unitCreatureType } from '@/scripts/seed/seed-library-lib';

type Row = {
    slug: string;
    abilities?: { id: string }[];
    statblock?: { creatureType?: string };
};

describe('HoMM unit creature types', () => {
    it('the library marks undead, mechanisms and elementals', () => {
        const types = UNITS.map((u) => unitCreatureType(u.abilities));

        expect(types.filter((t) => t === 'undead')).toHaveLength(22);
        expect(types.filter((t) => t === 'construct')).toHaveLength(6);
        expect(types.filter((t) => t === 'elemental')).toHaveLength(5);
    });

    it('the template rows carry the same type in the statblock', () => {
        for (const row of units as Row[]) {
            const type = unitCreatureType(
                (row.abilities ?? []) as Parameters<typeof unitCreatureType>[0]
            );

            expect(row.statblock?.creatureType, row.slug).toBe(type);
        }
    });
});
