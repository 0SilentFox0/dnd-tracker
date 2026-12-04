import { describe, expect, it } from 'vitest';

import { WfrpSpellListSchema } from '@/systems/wfrp/rules/ability-effects';

const base = { kind: 'wfrpSpellList', spellLists: ['School of Embers'] };

describe('WfrpSpellListSchema', () => {
    it('accepts 1..4 lists', () => {
        expect(WfrpSpellListSchema.safeParse(base).success).toBe(true);
        expect(
            WfrpSpellListSchema.safeParse({
                ...base,
                spellLists: ['a', 'b', 'c', 'd'],
            }).success
        ).toBe(true);
    });

    it('rejects empty, blank, too many and unknown fields', () => {
        for (const bad of [
            { ...base, spellLists: [] },
            { ...base, spellLists: [' '] },
            { ...base, spellLists: ['a', 'b', 'c', 'd', 'e'] },
            { ...base, extra: 1 },
        ])
            expect(WfrpSpellListSchema.safeParse(bad).success).toBe(false);
    });
});
