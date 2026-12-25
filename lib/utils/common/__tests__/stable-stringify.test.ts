import { describe, expect, it } from 'vitest';

import { jsonEqual } from '../stable-stringify';

describe('jsonEqual', () => {
    it('compares by reference or serialized value', () => {
        expect(jsonEqual({ a: 1 }, { a: 1 })).toBe(true);
        expect(jsonEqual({ a: 1 }, { a: 2 })).toBe(false);
        expect(jsonEqual(undefined, undefined)).toBe(true);
    });

    it('reads key order and an absent value as jsonb does', () => {
        expect(jsonEqual({ a: 1, b: 2, c: undefined }, { b: 2, a: 1 })).toBe(true);
        expect(jsonEqual({ a: null }, {})).toBe(false);
        expect(jsonEqual([1, 2], [2, 1])).toBe(false);
    });
});
