import { describe, expect, it } from 'vitest';

import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import { soulLostGuard } from '@/systems/wfrpcorruption/server/join-guard';

describe('soulLostGuard', () => {
    it('blocks a character whose soul is lost', () => {
        expect(
            soulLostGuard({
                characteristics: { corruption: { points: 3, soulLost: 'mental' } },
            })
        ).toBe(WFRP_ERRORS.BATTLE_CHARACTER_SOUL_LOST);
    });

    it('allows others', () => {
        expect(
            soulLostGuard({ characteristics: { corruption: { points: 3 } } })
        ).toBeUndefined();
        expect(soulLostGuard({ characteristics: null })).toBeUndefined();
    });
});
