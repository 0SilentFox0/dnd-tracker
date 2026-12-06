import { describe, expect, it } from 'vitest';

import { parseRollRows, pickRollRow } from '../roll-table';

describe('roll table', () => {
    it('parses one row per non-empty line', () => {
        expect(parseRollRows(' a \n\n b\n')).toEqual(['a', 'b']);
    });

    it('picks by the random value and handles empty tables', () => {
        expect(pickRollRow(['a', 'b', 'c'], () => 0)).toBe('a');
        expect(pickRollRow(['a', 'b', 'c'], () => 0.99)).toBe('c');
        expect(pickRollRow([])).toBeNull();
    });
});
