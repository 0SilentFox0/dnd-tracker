import { describe, expect, it } from 'vitest';

import { openTableSlots } from '../open-slots';
import { TABLE_SLOTS } from '../schema';

const open = (modules?: string[]) =>
    openTableSlots({ system: { key: 'wfrp', modules } });

describe('openTableSlots', () => {
    it('lists every table while all builtin modules are on', () => {
        expect(open()).toEqual([...TABLE_SLOTS]);
        expect(open([])).toEqual([...TABLE_SLOTS]);
    });

    it.each([
        ['wfrpdowntime', ['downtimeEvent']],
        ['wfrpcorruption', ['mutationPhysical', 'mutationMental']],
        ['wfrpmagic', ['miscastMinor', 'miscastMajor', 'wrath']],
    ])('drops only the tables of %s when it is switched off', (id, own) => {
        expect(open([`-${id}`])).toEqual(
            TABLE_SLOTS.filter((s) => !own.includes(s))
        );
    });
});
