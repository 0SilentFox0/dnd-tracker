import { createTranslator } from 'use-intl/core';
import { describe, expect, it } from 'vitest';

import { rollStory, STORY_TABLES } from '../tables';
import {
    APPEARANCE_QUESTIONS,
    STORY_BLOCKS,
    STORY_QUESTIONS,
} from '../types';

import { LOCALES } from '@/lib/i18n/config';
import en from '@/messages/en/wfrpCreation.json';
import enStory from '@/messages/en/wfrpStory.json';
import uk from '@/messages/uk/wfrpCreation.json';
import ukStory from '@/messages/uk/wfrpStory.json';
import { APPEARANCE_COLOURS } from '@/systems/wfrp/rules/species/colours';

const FORBIDDEN = /Reikland|Altdorf|Sigmar|Ranald|Empire|Імпері|Рейкл/i;

const locales = {
    uk: { creation: uk, story: ukStory },
    en: { creation: en, story: enStory },
} as const;

function lookup(messages: unknown, path: string): unknown {
    return path
        .split('.')
        .reduce<unknown>(
            (node, part) =>
                node && typeof node === 'object'
                    ? (node as Record<string, unknown>)[part]
                    : undefined,
            messages
        );
}

const textOf = (m: (typeof locales)[keyof typeof locales], key: string) =>
    lookup(key.startsWith('story.') ? m.creation : m.story, key);

const fixedRng = (roll: number) => () => (roll - 1 + 0.5) / 100;

describe('story tables', () => {
    it.each(STORY_QUESTIONS)('%s has 10 ascending rows ending at 100', (q) => {
        const rows = STORY_TABLES[q];

        expect(rows).toHaveLength(10);

        rows.forEach((row, i) => {
            if (i > 0) expect(row.max).toBeGreaterThan(rows[i - 1].max);
        });

        expect(rows[9].max).toBe(100);
    });

    it('rollStory picks the row by roll', () => {
        const r = rollStory('origin', fixedRng(37));

        expect(r.roll).toBe(37);
        expect(r.key).toBe('tables.origin.4');
    });

    describe.each(LOCALES)('%s texts', (locale) => {
        const messages = locales[locale];

        const keys = [
            ...STORY_QUESTIONS.flatMap((q) =>
                STORY_TABLES[q].map((row) => row.key)
            ),
            ...APPEARANCE_COLOURS.flatMap((c) => [
                `story.colours.${c}`,
                `story.hairColours.${c}`,
            ]),
            ...[...STORY_QUESTIONS, ...APPEARANCE_QUESTIONS].map(
                (q) => `questions.${q}`
            ),
            ...STORY_BLOCKS.map((b) => `blocks.${b.id}`),
        ];

        it('has every key as a non-empty string', () => {
            for (const key of keys) {
                const text = textOf(messages, key);

                expect(typeof text, key).toBe('string');
                expect((text as string).length, key).toBeGreaterThan(0);
            }
        });

        it.each(['colours', 'hairColours'] as const)(
            '%s holds the known colours and nothing else',
            (list) => {
                expect(Object.keys(messages.creation.story[list])).toEqual([
                    ...APPEARANCE_COLOURS,
                ]);
            }
        );

        it('the hair colour fits its sentence in the biography', () => {
            const t = createTranslator({ locale, messages: messages.story });

            const answer = messages.creation.story.hairColours['dark-brown'];

            expect(t('sentences.hair', { answer })).toBe(
                locale === 'uk'
                    ? 'Волосся темно-каштанове.'
                    : 'My hair is dark brown.'
            );
        });

        it('contains no book names', () => {
            for (const key of keys) {
                expect(textOf(messages, key) as string, key).not.toMatch(
                    FORBIDDEN
                );
            }
        });
    });
});
