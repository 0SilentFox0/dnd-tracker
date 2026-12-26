import { describe, expect, it } from 'vitest';

import { storedAs } from '../stored-as';

describe('storedAs', () => {
    it('takes a reordered document with trimmed strings', () => {
        expect(
            storedAs(
                { tags: ['a '], x: 1, y: undefined },
                { x: 1, tags: ['a'] }
            )
        ).toBe(true);
    });

    it('takes an untrimmed string stored as it was sent', () => {
        expect(storedAs({ text: 'a ' }, { text: 'a ' })).toBe(true);
    });

    it('refuses any other difference', () => {
        expect(storedAs({ tags: ['a'] }, { tags: ['a', 'b'] })).toBe(false);
        expect(storedAs({ tags: ['a'] }, { tags: ['a '] })).toBe(false);
        expect(storedAs({ x: 1 }, { x: 1, extra: true })).toBe(false);
    });
});
