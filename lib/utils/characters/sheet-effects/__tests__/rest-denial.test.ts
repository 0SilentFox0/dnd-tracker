import { describe, expect, it } from 'vitest';

import { mayDenyRest, restDenial } from '../rest-denial';

const entry = (id: string, flag: boolean, expiresAt = 1000) => ({
    id,
    spellId: id,
    name: id,
    casterId: 'c',
    casterName: 'c',
    expiresAt,
    modifiers: flag
        ? [{ kind: 'flag', flag: 'noRestBenefit' }]
        : [{ kind: 'flag', flag: 'revealed' }],
});

describe('rest denial', () => {
    it('detects the flag in the raw column', () => {
        expect(mayDenyRest([entry('a', true)])).toBe(true);
        expect(mayDenyRest([entry('a', false)])).toBe(false);
        expect(mayDenyRest(null)).toBe(false);
    });

    it('a live flag denies the rest and is consumed, other effects stay', () => {
        const r = restDenial([entry('dream', true), entry('other', false)], 10);

        expect(r.denied).toBe(true);
        expect(r.kept.map((e) => e.id)).toEqual(['other']);
    });

    it('an expired flag does not deny', () => {
        expect(restDenial([entry('dream', true, 5)], 10).denied).toBe(false);
    });
});
