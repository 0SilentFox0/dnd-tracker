import { describe, expect, it, vi } from 'vitest';

import type { Locale } from '@/lib/i18n/config';
import { formatText } from '@/lib/i18n/translate/text-ref';
import { describeCharacterLog } from '@/lib/utils/characters/resources/describe-log';
import { RulesetSchema } from '@/lib/utils/rules/schema';

const D20_RULES = RulesetSchema.parse({ system: { key: 'd20' } });

const getTranslator = async (locale: Locale) =>
    (
        await vi.importActual<typeof import('@/lib/i18n/translate/translator')>(
            '@/lib/i18n/translate/translator'
        )
    ).getTranslator(locale);

describe('describeCharacterLog', () => {
    it.each([
        [
            {
                kind: 'check',
                data: {
                    label: 'Скритність',
                    rolls: [11, 20],
                    total: 23,
                    mode: 'advantage',
                    inspiration: true,
                },
            },
            'rest.log.roll',
            '🎲 Скритність: 11 / 20 → 23 (перевага) · натхнення',
        ],
        [
            {
                kind: 'save',
                data: {
                    label: 'Рятівний кидок: Мудрість',
                    rolls: [],
                    total: 0,
                    autoFail: true,
                },
            },
            'rest.log.roll',
            '🎲 Рятівний кидок: Мудрість: автопровал',
        ],
        [
            {
                kind: 'check',
                data: {
                    rolls: [4, 5],
                    total: 9,
                    mode: 'normal',
                    manualCrit: true,
                },
            },
            'rest.log.roll',
            '🎲 Кидок: 4 / 5 → 9 · крит (вручну)',
        ],
        [
            { kind: 'check', data: { rolls: [4], total: 6, mode: 'normal' } },
            'rest.log.roll',
            '🎲 Кидок: 4 → 6',
        ],
        [
            {
                kind: 'hit_die',
                data: {
                    die: 10,
                    roll: 6,
                    healed: 8,
                    hpBefore: 10,
                    hpAfter: 18,
                },
            },
            'rest.log.hitDie',
            '🎲 Кістка хітів d10: 6 → +8 HP (10 → 18)',
        ],
        [
            { kind: 'xp', data: { amount: -50, total: 0 } },
            'rest.log.xp',
            '⭐ Досвід -50 (разом 0)',
        ],
        [
            { kind: 'xp', data: { amount: 50, total: 80, note: 'Бій' } },
            'rest.log.xp',
            '⭐ Досвід +50 (разом 80) · Бій',
        ],
        [
            {
                kind: 'battle_result',
                data: { hpBefore: 20, hpAfter: 0, maxHp: 20, dead: true },
            },
            'rest.log.battleResult',
            '⚔ Після бою: HP 20 → 0 / 20 · загинув',
        ],
        [
            { kind: 'short_rest', data: {} },
            'rest.log.shortRest',
            '☕ Короткий відпочинок',
        ],
        [
            {
                kind: 'short_rest',
                data: {
                    restAbilities: [
                        { ability: 'Лідер', sourceId: 'a', targetId: 'b', tempHp: 7 },
                    ],
                },
            },
            'rest.log.restAbility',
            '☕ Короткий відпочинок · Лідер · тимчасові HP +7',
        ],
        [
            { kind: 'inspiration', data: { value: false } },
            'rest.log.inspirationRemoved',
            '✦ Натхнення знято',
        ],
        [
            { kind: 'arcane_recovery', data: { levels: 3 } },
            'rest.log.arcaneRecovery',
            '🔮 Arcane Recovery: відновлено 3 кіл слотів',
        ],
        [
            {
                kind: 'spell_cast',
                data: { name: 'Light', castLevel: 1, ritual: true },
            },
            'rest.log.spellCast',
            '✨ Закляття Light (рівень 1) · ритуал',
        ],
        [
            {
                kind: 'spell_cast',
                data: {
                    name: 'Spark',
                    castLevel: 0,
                    test: { success: false, mishap: true },
                },
            },
            'rest.log.spellCast',
            '✨ Закляття Spark · тест провалено · мискаст',
        ],
        [
            {
                kind: 'spell_cast',
                data: {
                    name: 'Teleport',
                    travel: { markerName: 'Фортеця', companions: 2 },
                },
            },
            'rest.log.spellTravel',
            '✨ Teleport: перенесення до «Фортеця» разом з 2 супутн.',
        ],
        [
            {
                kind: 'spell_cast',
                data: { name: 'Teleport', travel: { companions: 0 } },
            },
            'rest.log.spellTravelSecret',
            '✨ Teleport: перенесення',
        ],
        [
            {
                kind: 'dm_request',
                data: { name: 'Augury', question: 'Безпечно?' },
            },
            'rest.log.dmRequest',
            '❓ Закляття Augury · питання: Безпечно? · чекає відповіді',
        ],
        [
            {
                kind: 'dm_request',
                data: { name: 'Augury', question: 'Безпечно?', answer: 'Так' },
            },
            'rest.log.dmRequest',
            '❓ Закляття Augury · питання: Безпечно? · відповідь ДМа: Так',
        ],
    ] as const)('%j', async (entry, key, text) => {
        const described = describeCharacterLog(entry as never, D20_RULES);

        expect(described.key).toBe(key);
        expect(
            (await getTranslator('uk'))(described.key, described.params)
        ).toBe(text);
    });

    it('en: roll with advantage and inspiration', async () => {
        const described = describeCharacterLog(
            {
                kind: 'check',
                data: {
                    label: 'Stealth',
                    rolls: [11, 20],
                    total: 23,
                    mode: 'advantage',
                    inspiration: true,
                },
            },
            D20_RULES
        );

        expect(
            (await getTranslator('en'))(described.key, described.params)
        ).toBe('🎲 Stealth: 11 / 20 → 23 (advantage) · inspiration');
    });
});

describe('arcane recovery line by what came back', () => {
    const line = async (data: Record<string, unknown>, locale: Locale) => {
        const t = await getTranslator(locale);

        const { key, params, textParams } = describeCharacterLog(
            { kind: 'arcane_recovery', data },
            D20_RULES
        );

        return t(key, {
            ...params,
            ...Object.fromEntries(
                Object.entries(textParams ?? {}).map(([k, v]) => [
                    k,
                    formatText(t, v),
                ])
            ),
        });
    };

    const mana = { picks: { mana: 1 }, levels: 3 };

    const copies = { picks: { '1:a': 2, '3:b': 1 }, levels: 5 };

    it.each([
        [
            'mana with the campaign name',
            { ...mana, mana: 6, pool: 'Ефір' },
            '🔮 Arcane Recovery: поповнено запас «Ефір» (+6)',
            '🔮 Arcane Recovery: Ефір restored (+6)',
        ],
        [
            'mana with the default name',
            { ...mana, mana: 6 },
            '🔮 Arcane Recovery: поповнено запас «Мана» (+6)',
            '🔮 Arcane Recovery: Mana restored (+6)',
        ],
        [
            'a stored mana line',
            mana,
            '🔮 Arcane Recovery: поповнено запас «Мана»',
            '🔮 Arcane Recovery: Mana restored',
        ],
        [
            'copies',
            { ...copies, copies: 'Shield ×2, Fireball ×1' },
            '🔮 Arcane Recovery: відновлено копій: 3 (Shield ×2, Fireball ×1)',
            '🔮 Arcane Recovery: recovered copies: 3 (Shield ×2, Fireball ×1)',
        ],
        [
            'stored copies',
            copies,
            '🔮 Arcane Recovery: відновлено копій: 3',
            '🔮 Arcane Recovery: recovered copies: 3',
        ],
        [
            'slots',
            { picks: { '1': 1, '2': 1 }, levels: 3 },
            '🔮 Arcane Recovery: відновлено 3 кіл слотів',
            '🔮 Arcane Recovery: recovered 3 slot levels',
        ],
    ])('%s', async (_name, data, uk, en) => {
        expect(await line(data, 'uk')).toBe(uk);
        expect(await line(data, 'en')).toBe(en);
    });
});
