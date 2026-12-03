import { describe, expect, it } from 'vitest';

import { attributesOf, withFirstAttribute } from '../attributes';
import { SpellMagicSchema } from '../schema';

const base = { cn: 4, kind: 'arcane' as const };

describe('attributesOf', () => {
    it('wraps an object and passes a list through', () => {
        const a = { condition: 'ablaze', levels: 1 };

        expect(attributesOf({ attribute: a })).toEqual([a]);
        expect(
            attributesOf({ attribute: [a, { condition: 'stunned' }] })
        ).toHaveLength(2);
        expect(attributesOf(undefined)).toEqual([]);
    });

    it('round-trips an object and a list through the schema', () => {
        const obj = { ...base, attribute: { condition: 'ablaze', levels: 2 } };

        const list = {
            ...base,
            attribute: [
                { condition: 'ablaze', perSl: 2, rounds: { formula: 'wpb' } },
                { condition: 'stunned', rounds: 3, endTest: 'wp' },
            ],
        };

        expect(
            SpellMagicSchema.parse(JSON.parse(JSON.stringify(obj)))
        ).toMatchObject(obj);
        expect(
            SpellMagicSchema.parse(JSON.parse(JSON.stringify(list)))
        ).toMatchObject(list);
    });

    it('keeps the shape when the first entry is replaced', () => {
        const e = { condition: 'ablaze' };

        expect(
            withFirstAttribute({ attribute: e }, { condition: 'x' })
        ).toEqual({ condition: 'x' });
        expect(
            withFirstAttribute(
                { attribute: [e, { condition: 'y' }] },
                undefined
            )
        ).toEqual([{ condition: 'y' }]);
    });
});
