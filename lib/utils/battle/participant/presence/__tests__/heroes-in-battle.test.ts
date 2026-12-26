import { describe, expect, it } from 'vitest';

import { heroIdsIn } from '../heroes-in-battle';

import { persistedHeroes } from '@/lib/server/battles/store/persist-resources';
import { placed } from '@/lib/utils/battle/__tests__/fixtures/placed';

const copy = (id: string, over = {}) => {
    const p = placed(id);

    return {
        ...p,
        basicInfo: {
            ...p.basicInfo,
            sourceId: 'ch1',
            sourceType: 'character' as const,
            ...over,
        },
    };
};

describe('one hero, one sheet', () => {
    it('an old doubled hero writes the sheet once', () => {
        const heroes = persistedHeroes([copy('a'), copy('b')]);

        expect(heroes.map((h) => h.basicInfo.id)).toEqual(['a']);
    });

    it('an extra turn slot and a unit are not a hero of the battle', () => {
        expect(
            heroIdsIn([
                copy('slot', { isExtraTurnSlot: true }),
                copy('unit', { sourceType: 'unit' as const }),
            ])
        ).toEqual(new Set());
    });
});
