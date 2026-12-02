import { describe, expect, it, vi } from 'vitest';

import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';

vi.mock('server-only', () => ({}));

// the global setup stubs the translator; this test needs the real catalogs
const { getTranslator } = await vi.importActual<
    typeof import('@/lib/i18n/translator')
>('@/lib/i18n/translator');

const { translateErrorBody } = await import('@/lib/utils/api/translate-error');

describe('WFRP_ERRORS translation', () => {
    it('the server translator loads the wfrpErrors namespace', async () => {
        const body = translateErrorBody(await getTranslator('uk'), {
            error: 'wfrpErrors.noFortune',
        });

        expect(body.error).not.toBe('wfrpErrors.noFortune');
        expect(body.errorKey).toBe('wfrpErrors.noFortune');
    });

    it.each([
        ['uk', 'NO_FORTUNE', 'У героя немає Удачі'],
        ['uk', 'CAREER_MAX_TIER', "Персонаж уже на останньому рівні кар'єри"],
        ['uk', 'CHARGE_TOO_FAR', 'Ціль за межами дистанції бігу'],
        ['en', 'NO_FORTUNE', 'The hero has no Fortune'],
        [
            'en',
            'CAREER_MAX_TIER',
            'The character is already at the last career tier',
        ],
        ['en', 'CHARGE_TOO_FAR', 'The target is beyond Run range'],
    ] as const)('%s %s keeps its text', async (locale, code, text) => {
        const { error } = translateErrorBody(await getTranslator(locale), {
            error: WFRP_ERRORS[code],
        });

        expect(error).toBe(text);
    });
});
