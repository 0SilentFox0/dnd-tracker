import { describe, expect, it } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import en from '@/messages/en/errors.json';
import uk from '@/messages/uk/errors.json';

describe('BATTLE_VERBAL_CAST_BLOCKED', () => {
    it('has its own text in both locales, distinct from the generic caster error', () => {
        const key = API_ERRORS.BATTLE_VERBAL_CAST_BLOCKED.replace('errors.', '');

        expect(API_ERRORS.BATTLE_VERBAL_CAST_BLOCKED).not.toBe(
            API_ERRORS.BATTLE_CASTER_CANNOT_CAST
        );
        expect((en as unknown as Record<string, string>)[key]).toBeTruthy();
        expect((uk as unknown as Record<string, string>)[key]).toBeTruthy();
    });
});
