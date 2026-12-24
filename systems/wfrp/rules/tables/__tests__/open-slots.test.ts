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

    it('drops only the tables of a module that is switched off', () => {
        expect(open(['-wfrpdowntime'])).toEqual(
            TABLE_SLOTS.filter((s) => s !== 'downtimeEvent')
        );
    });
});
