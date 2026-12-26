import { describe, expect, it } from 'vitest';

import { halfProficiencyOf } from '@/lib/utils/characters/skills/half';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { d20HalfProficiency } from '@/systems/d20/rules/sheet/half-proficiency';
import type {
    GameClassData,
    ResolvedClassEntry,
} from '@/systems/d20/types/classes';

const entry = (half?: boolean, level = 2): ResolvedClassEntry =>
    ({
        level,
        class: { proficiencies: { half } } as GameClassData,
    }) as ResolvedClassEntry;

describe('d20HalfProficiency', () => {
    it('is true when any class carries the flag', () => {
        expect(d20HalfProficiency([entry(true)])).toBe(true);
        expect(d20HalfProficiency([entry(false), entry(true)])).toBe(true);
    });

    it('applies from class level 2 only', () => {
        expect(d20HalfProficiency([entry(true, 1)])).toBe(false);
        expect(d20HalfProficiency([entry(true, 2)])).toBe(true);
    });

    it('is false without the flag, classes or a resolved class', () => {
        expect(d20HalfProficiency([entry()])).toBe(false);
        expect(d20HalfProficiency([])).toBe(false);
        expect(
            d20HalfProficiency([{ class: null } as ResolvedClassEntry])
        ).toBe(false);
    });
});

describe('halfProficiencyOf', () => {
    it('asks the rule system of the ruleset', () => {
        expect(halfProficiencyOf(DEFAULT_RULES, [entry(true)])).toBe(true);
        expect(halfProficiencyOf(DEFAULT_RULES, [entry()])).toBe(false);
        expect(halfProficiencyOf(DEFAULT_RULES, [])).toBe(false);
    });
});
