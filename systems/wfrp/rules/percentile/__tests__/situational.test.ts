import { describe, expect, it } from 'vitest';

import { situationsFor } from '../situational';
import { COOL_REF } from '../test-bonus';

const entry = (test: string, when: string, source = 'Talent') => ({
    test,
    when,
    source,
});

describe('situationsFor', () => {
    it('keeps entries whose test key matches the roll', () => {
        const list = [entry('charm', 'begging'), entry('cool', 'fear')];

        expect(situationsFor(list, COOL_REF)).toEqual([entry('cool', 'fear')]);
    });

    it('returns an empty list when nothing is declared', () => {
        expect(situationsFor(undefined, COOL_REF)).toEqual([]);
    });

    it('drops duplicates of the same source and situation', () => {
        const dup = entry('cool', 'fear');

        expect(situationsFor([dup, dup], COOL_REF)).toHaveLength(1);
    });
});
