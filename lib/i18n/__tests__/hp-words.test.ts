import { describe, expect, it } from 'vitest';

import { LOCALES, NAMESPACES } from '../config';
import { hpRulesOf, withHpWords } from '../hp-words';
import { loadMessages } from '../messages';

const wfrp = { key: 'wfrp' };

const say = (locale: 'uk' | 'en', text: string) =>
    withHpWords({ text }, hpRulesOf(wfrp, locale) ?? []).text;

const strings = (value: unknown): string[] =>
    typeof value === 'string'
        ? [value]
        : Object.values(value as object).flatMap(strings);

describe('hit point words of a system', () => {
    it('d20 and an unknown system keep the catalog', () => {
        expect(hpRulesOf({ key: 'dnd5e' }, 'uk')).toBeNull();
        expect(hpRulesOf({ key: 'nope' }, 'uk')).toBeNull();
        expect(hpRulesOf(null, 'uk')).toBeNull();
    });

    it.each(LOCALES)('leaves no "HP" in any %s text for WFRP', async (l) => {
        const rewritten = withHpWords(
            await loadMessages(l, NAMESPACES),
            hpRulesOf(wfrp, l) ?? []
        );

        expect(
            strings(rewritten).filter((text) =>
                /(?<![A-Za-z])HP(?![A-Za-z])|ХП/.test(text)
            )
        ).toEqual([]);
    });

    it.each([
        ['uk', '{target} −{amount} HP', '{target} −{amount} ран'],
        ['uk', 'HP і шкода ×1.1', 'Рани і шкода ×1.1'],
        ['uk', 'Повернути з 1 HP?', 'Повернути з 1 раною?'],
        ['uk', 'двійник, 1 HP; гине', 'двійник, 1 рана; гине'],
        ['uk', 'макс. HP −{amount}', 'макс. ран −{amount}'],
        ['uk', 'при 10 HP і {hp} HP', 'при 10 ран і {hp} ран'],
        ['en', 'wakes up with 1 HP', 'wakes up with 1 Wound'],
        ['en', 'max HP', 'max Wounds'],
    ] as const)('%s: %s', (locale, from, to) => {
        expect(say(locale, from)).toBe(to);
    });
});
