import { describe, expect, it } from 'vitest';

import { AttributeEntrySchema } from '@/lib/utils/spells/model/attribute-schema';

const parse = (v: unknown) => AttributeEntrySchema.safeParse(v).success;

describe('AttributeEntrySchema v2', () => {
    it('accepts every v2 field', () => {
        expect(
            parse({
                condition: 'stunned',
                rounds: 3,
                endTest: 'int',
                lock: true,
                breakOnDamage: true,
                strength: { formula: 'wp' },
                roundTest: { test: 'endurance', at: 'roundStart', onFail: 'loseTurn' },
                resist: { test: 'cool', when: 'wounded' },
                then: { condition: 'fatigued', levels: 2, rounds: 2 },
                ifState: { condition: 'prone', swap: 'unconscious' },
            })
        ).toBe(true);
    });

    it('rejects malformed nested fields and lock: false', () => {
        expect(parse({ condition: 'a', lock: false })).toBe(false);
        expect(parse({ condition: 'a', roundTest: { test: 'x', at: 'later', onFail: 'loseTurn' } })).toBe(false);
        expect(parse({ condition: 'a', then: { condition: 'b', extra: 1 } })).toBe(false);
        expect(parse({ condition: 'a', ifState: { condition: 'b' } })).toBe(false);
        expect(parse({ condition: 'a', then: { condition: 'b', levels: 4 } })).toBe(false);
    });

    it('rejects a lock without rounds or endTest, a then without rounds, a loseTurn at round end', () => {
        expect(parse({ condition: 'a', lock: true })).toBe(false);
        expect(parse({ condition: 'a', lock: true, endTest: 'int' })).toBe(true);
        expect(parse({ condition: 'a', then: { condition: 'b' } })).toBe(false);
        expect(
            parse({ condition: 'a', roundTest: { test: 'x', at: 'roundEnd', onFail: 'loseTurn' } })
        ).toBe(false);
    });
});
