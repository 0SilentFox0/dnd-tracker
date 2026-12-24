import { describe, expect, it } from 'vitest';

import { purgeCorruption } from '../purge';

const mutation = {
    id: 'm',
    at: '',
    kind: 'physical' as const,
    roll: 1,
    text: 'x',
    effects: [],
};

describe('purgeCorruption', () => {
    it('lowers points and keeps mutations', () => {
        const s = { points: 5, mutations: [mutation] };

        expect(purgeCorruption(s, 2)).toEqual({
            points: 3,
            mutations: [mutation],
        });
    });

    it('never goes below zero and drops the undo snapshot', () => {
        const s = {
            points: 1,
            mutations: [],
            last: { id: 'g' } as never,
        };

        expect(purgeCorruption(s, 4)).toEqual({ points: 0, mutations: [] });
    });
});
