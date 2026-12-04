import { describe, expect, it } from 'vitest';

import {
    WfrpDowntimeModSchema,
    WfrpSpellListSchema,
} from '@/systems/wfrp/rules/ability-effects';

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

describe('WfrpDowntimeModSchema', () => {
    const mod = { kind: 'wfrpDowntimeMod', endeavour: 'earn', coins: 2 };

    it('accepts earn coins, alt skills and non-earn sl', () => {
        for (const ok of [
            mod,
            { ...mod, coins: undefined, altSkills: ['bribery'] },
            { kind: 'wfrpDowntimeMod', endeavour: 'tend', sl: 1 },
            { kind: 'wfrpDowntimeMod', endeavour: 'any', unitsSl: true },
        ])
            expect(WfrpDowntimeModSchema.safeParse(ok).success).toBe(true);
    });

    it('rejects empty, sl 0, and coins or alt skills outside earn', () => {
        for (const bad of [
            { kind: 'wfrpDowntimeMod', endeavour: 'earn' },
            { ...mod, coins: undefined, sl: 0 },
            { ...mod, endeavour: 'tend' },
            { ...mod, coins: 21 },
            { kind: 'wfrpDowntimeMod', endeavour: 'train', altSkills: ['a'] },
        ])
            expect(WfrpDowntimeModSchema.safeParse(bad).success).toBe(false);
    });
});
