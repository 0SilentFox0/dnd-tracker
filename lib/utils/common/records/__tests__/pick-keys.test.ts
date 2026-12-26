import { describe, expect, it } from 'vitest';

import { pickKeys } from '../pick-keys';

describe('pickKeys', () => {
    it('takes the listed keys and nothing else', () => {
        expect(pickKeys({ a: 1, b: null, c: 'x' }, ['a', 'b'])).toEqual({
            a: 1,
            b: null,
        });
    });

    it('keeps an absent key as undefined', () => {
        const from: { a: number; b?: string } = { a: 1 };

        expect(Object.keys(pickKeys(from, ['a', 'b']))).toEqual(['a', 'b']);
    });
});
