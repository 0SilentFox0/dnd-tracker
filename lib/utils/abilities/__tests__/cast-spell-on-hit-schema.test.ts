import { describe, expect, it } from 'vitest';

import { EffectSchema } from '@/lib/utils/abilities/schema';

const flag = (extra: object) =>
    EffectSchema.safeParse({
        kind: 'flag',
        flag: 'castSpellOnHit',
        spellIds: ['slow'],
        ...extra,
    }).success;

describe('castSpellOnHit.chance', () => {
    it('is optional and bounded to 1-100', () => {
        expect(flag({})).toBe(true);
        expect(flag({ chance: 25 })).toBe(true);
        expect(flag({ chance: 0 })).toBe(false);
        expect(flag({ chance: 101 })).toBe(false);
        expect(flag({ chance: 12.5 })).toBe(false);
    });
});
