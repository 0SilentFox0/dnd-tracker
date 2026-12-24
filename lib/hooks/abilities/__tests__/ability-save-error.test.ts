import { describe, expect, it } from 'vitest';

import { ApiError } from '@/lib/api/client';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { abilitySaveError } from '@/lib/hooks/abilities';
import { makeT } from '@/lib/i18n/test/mock-t';

describe('abilitySaveError', () => {
    it('збирає лише помилки вмінь з 400', () => {
        const err = new ApiError('x', 400, '/u', {
            error: API_ERRORS.INVALID_BODY,
            issues: [
                { path: ['abilities', 0, 'effects'], message: 'погано' },
                { path: ['name'], message: 'інше' },
            ],
        });

        expect(abilitySaveError(err, 'fb', makeT('abilityEditor'))).toBe(
            'abilityEditor.save.errors {"list":"0.effects: погано"}'
        );
    });

    it('інакше — повідомлення помилки', () => {
        expect(
            abilitySaveError(new Error('мережа'), 'fb', makeT('abilityEditor'))
        ).toBe('мережа');
        expect(abilitySaveError('?', 'fb', makeT('abilityEditor'))).toBe('fb');
    });
});
