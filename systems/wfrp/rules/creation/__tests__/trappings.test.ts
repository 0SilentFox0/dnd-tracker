import { describe, expect, it } from 'vitest';

import { CAREER_CLASSES, TRAPPING_KEYS } from '../trappings';

import { LOCALES } from '@/lib/i18n/config';
import en from '@/messages/en/wfrpTrappings.json';
import uk from '@/messages/uk/wfrpTrappings.json';

const texts = { uk, en };

describe('starting trappings', () => {
    it.each(LOCALES)('every class and every item has a name in %s', (locale) => {
        expect(Object.keys(texts[locale].classes)).toEqual([...CAREER_CLASSES]);
        expect(Object.keys(texts[locale].items)).toEqual([...TRAPPING_KEYS]);
    });
});
