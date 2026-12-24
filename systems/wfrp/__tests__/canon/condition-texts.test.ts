import { describe, expect, it } from 'vitest';

import { CANON, LEGACY } from './book-example';

import { textOf } from '@/lib/i18n/test/text';
import {
    conditionDescription,
    WFRP_CONDITION_KEYS,
    type WfrpConditionKey,
} from '@/systems/wfrp/rules/conditions/catalog';

const OLD_NUMBERS = /[+−-]\d0|\d%/;

const REWRITTEN: WfrpConditionKey[] = [
    'prone',
    'surprised',
    'blinded',
    'bleeding',
];

describe.each(['uk', 'en'] as const)('condition texts, %s', (locale) => {
    const text = (key: WfrpConditionKey, edition: typeof CANON) =>
        textOf(conditionDescription(key, edition), locale);

    it('[p184-187] canon texts name no percent penalty of the older edition', () => {
        const stale = WFRP_CONDITION_KEYS.map((key) => text(key, CANON)).filter(
            (line) => OLD_NUMBERS.test(line)
        );

        expect(stale).toEqual([]);
    });

    it('a condition stored without the model keeps the text of the older edition', () => {
        for (const key of REWRITTEN)
            expect(text(key, LEGACY)).toMatch(OLD_NUMBERS);
    });
});

describe('what the canon texts promise', () => {
    it.each([
        ['prone', 'get Advantage'],
        ['surprised', '+1 SL, no defence'],
        ['blinded', 'Disadvantage to own attacks'],
        ['bleeding', 'at 0 Wounds an Endurance test or Unconscious'],
    ] as const)('%s', (key, part) => {
        expect(textOf(conditionDescription(key, CANON), 'en')).toContain(part);
    });
});
