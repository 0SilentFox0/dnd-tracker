import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    castFormulaContext,
    castValueOr,
    freezeCastValues,
} from '@/lib/utils/abilities/engine/core/formula/cast-values';
import {
    CastValueSchema,
    isCastValue,
} from '@/lib/utils/abilities/schema/cast-value';
import { slotOf } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';

const wfrp = (wp: number) => {
    const p = makeParticipant({ id: 'w' });

    return {
        ...p,
        abilities: {
            ...p.abilities,
            system: slotOf({
                ...DEFAULT_CHARACTERISTICS,
                base: { ...DEFAULT_CHARACTERISTICS.base, wp },
            }),
        },
    };
};

describe('CastValue', () => {
    it('schema takes a number or an exact { cast }', () => {
        expect(CastValueSchema.safeParse(3).success).toBe(true);
        expect(CastValueSchema.safeParse({ cast: 'wpb' }).success).toBe(true);
        expect(CastValueSchema.safeParse({ cast: '' }).success).toBe(false);
        expect(
            CastValueSchema.safeParse({ cast: 'wpb', formula: 'x' }).success
        ).toBe(false);
    });

    it('isCastValue matches only an object with the single key cast', () => {
        expect(isCastValue({ cast: 'wpb' })).toBe(true);
        expect(isCastValue({ cast: 'wpb', x: 1 })).toBe(false);
        expect(isCastValue({ formula: 'wpb' })).toBe(false);
        expect(isCastValue(4)).toBe(false);
    });
});

describe('freezeCastValues', () => {
    const ctx = castFormulaContext(wfrp(42), 5);

    it('evaluates a caster variable', () => {
        expect(freezeCastValues({ cast: 'wpb' }, ctx)).toBe(4);
    });

    it('exposes sl', () => {
        expect(freezeCastValues({ cast: '1+floor(sl/2)' }, ctx)).toBe(3);
    });

    it('replaces nested values everywhere', () => {
        const out = freezeCastValues(
            { a: [{ v: { cast: 'wpb' } }, 1], b: { c: { cast: 'sl' } } },
            ctx
        );

        expect(out).toEqual({ a: [{ v: 4 }, 1], b: { c: 5 } });
    });

    it('leaves { formula } and multi-key objects alone', () => {
        const input = { f: { formula: 'wpb' }, m: { cast: 'wpb', x: 1 } };

        expect(freezeCastValues(input, ctx)).toBe(input);
    });

    it('returns the same reference when nothing is frozen', () => {
        const input = { a: [1, { b: 'x' }], c: null };

        expect(freezeCastValues(input, ctx)).toBe(input);
    });

    it('a broken formula becomes 0, not NaN', () => {
        expect(freezeCastValues({ cast: '((' }, ctx)).toBe(0);
        expect(freezeCastValues({ cast: 'nope' }, ctx)).toBe(0);
    });
});

describe('castValueOr', () => {
    it('numbers pass through and clamp', () => {
        expect(castValueOr(9, wfrp(42), [-6, 6])).toBe(6);
        expect(castValueOr(3, wfrp(42))).toBe(3);
    });

    it('an unfrozen { cast } reads from the bearer with sl = 0', () => {
        expect(castValueOr({ cast: 'wpb' }, wfrp(42))).toBe(4);
        expect(castValueOr({ cast: 'sl' }, wfrp(42))).toBe(0);
    });
});
