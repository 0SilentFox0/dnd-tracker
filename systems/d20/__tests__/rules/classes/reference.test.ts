import { describe, expect, it, vi } from 'vitest';

import type { Translator } from '@/lib/i18n/translate/translator';
import {
    classSummaryText,
    toClassForReference,
} from '@/systems/d20/rules/classes/reference/reference';
import type { GameClassData } from '@/systems/d20/types/classes';

describe('toClassForReference', () => {
    const base = {
        id: 'c',
        name: 'Жрець',
        icon: null,
        color: null,
        hitDie: 8 as const,
        savingThrows: ['wisdom' as const],
        proficiencies: { armor: ['Легкі'], weapons: [], tools: [] },
        skillChoices: { count: 2, from: ['Медицина'] },
        caster: 'full' as const,
        spellcastingAbility: 'wisdom' as const,
        features: [
            {
                level: 3,
                abilities: [
                    { id: 'a', name: 'B', description: 'bb' },
                    { id: 'b', name: 'A' },
                ],
            },
            { level: 1, description: 'Опис', abilities: [] },
        ],
        subclassLevel: 3,
        subclasses: [],
    };

    it('віддає зведення ключами з id-параметрами і сортує вміння за рівнем', () => {
        const c = toClassForReference(base as unknown as GameClassData);

        expect(c.summary).toEqual([
            { key: 'hitDie', params: { die: 8 } },
            { key: 'savingThrows', params: { list: 'wisdom' } },
            {
                key: 'casterAbility',
                params: { caster: 'full', ability: 'wisdom' },
            },
            { key: 'armor', params: { list: 'Легкі' } },
            { key: 'skills', params: { count: 2, list: 'Медицина' } },
        ]);
        expect(c.features.map((f) => f.level)).toEqual([1, 3, 3]);
    });

    it('carries ability and subclass icons into the reference', () => {
        const c = toClassForReference({
            ...base,
            features: [
                {
                    level: 1,
                    abilities: [
                        { id: 'a', name: 'Rage', icon: 'https://x/r.webp' },
                        { id: 'b', name: 'Plain' },
                    ],
                },
            ],
            subclasses: [
                {
                    id: 's',
                    name: 'Berserker',
                    icon: 'https://x/s.webp',
                    features: [
                        {
                            level: 3,
                            abilities: [
                                {
                                    id: 'c',
                                    name: 'Frenzy',
                                    icon: 'https://x/f.webp',
                                },
                            ],
                        },
                    ],
                },
            ],
        } as unknown as GameClassData);

        expect(c.features.map((f) => f.icon)).toEqual([
            'https://x/r.webp',
            null,
        ]);
        expect(c.subclasses[0].icon).toBe('https://x/s.webp');
        expect(c.subclasses[0].features[0].icon).toBe('https://x/f.webp');
    });

    it.each([
        ['uk', 'Навички: будь-які 3'],
        ['en', 'Skills: any 3'],
    ] as const)(
        'a class without a skill list says that any will do (%s)',
        async (locale, text) => {
            const { getTranslator } = await vi.importActual<
                typeof import('@/lib/i18n/translate/translator')
            >('@/lib/i18n/translate/translator');

            const real: Translator = await getTranslator(locale);

            const { summary } = toClassForReference({
                ...base,
                skillChoices: { count: 3, from: [] },
            } as unknown as GameClassData);

            expect(
                summary.map((line) => classSummaryText(real, line)).at(-1)
            ).toBe(text);
        }
    );

    it('з реальним uk-каталогом зведення читається як раніше', async () => {
        const { getTranslator } = await vi.importActual<
            typeof import('@/lib/i18n/translate/translator')
        >('@/lib/i18n/translate/translator');

        const real: Translator = await getTranslator('uk');

        const c = toClassForReference(base as unknown as GameClassData);

        expect(c.summary.map((line) => classSummaryText(real, line))).toEqual([
            "Кістка здоров'я: к8",
            'Рятівні кидки: Мудрість',
            'Повний заклинач (Мудрість)',
            'Обладунки: Легкі',
            'Навички: 2 з Медицина',
        ]);
    });
});
