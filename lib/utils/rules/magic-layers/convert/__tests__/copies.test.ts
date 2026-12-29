import { describe, expect, it } from 'vitest';

import { autoCopies } from '../copies';

const known = [
    { id: 'a', level: 1 },
    { id: 'b', level: 1 },
    { id: 'cantrip', level: 0 },
];

describe('autoCopies', () => {
    it('gives the places out in turn', () => {
        expect(autoCopies({ '1': 3 }, known, false)).toEqual({
            '1:a': 2,
            '1:b': 1,
        });
    });

    it('raises the nearest lower spells where a level has none', () => {
        expect(
            autoCopies({ '3': 2 }, [...known, { id: 'c', level: 2 }], true)
        ).toEqual({ '3:c': 2 });
        expect(autoCopies({ '3': 2 }, known, true)).toEqual({
            '3:a': 1,
            '3:b': 1,
        });
    });

    it('leaves the places empty without raising', () => {
        expect(autoCopies({ '2': 2 }, known, false)).toEqual({});
        expect(
            autoCopies({ '1': 2 }, [{ id: 'cantrip', level: 0 }], true)
        ).toEqual({});
    });
});
