import { createTranslator } from 'use-intl/core';
import { describe, expect, it } from 'vitest';

import { APPEARANCE_COLOURS } from '../colours';
import { rollStory, STORY_TABLES } from '../tables';
import {
    APPEARANCE_QUESTIONS,
    STORY_BLOCKS,
    STORY_QUESTIONS,
} from '../types';

import { LOCALES } from '@/lib/i18n/config';
import enColours from '@/messages/en/heroColours.json';
import enStory from '@/messages/en/heroStory.json';
import ukColours from '@/messages/uk/heroColours.json';
import ukStory from '@/messages/uk/heroStory.json';

const FORBIDDEN = /Reikland|Altdorf|Sigmar|Ranald|Empire|Імпері|Рейкл/i;

const locales = {
    uk: { story: { ...ukStory, ...ukColours } },
    en: { story: { ...enStory, ...enColours } },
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
    lookup(m.story, key);

const fixedRng = (roll: number) => () => (roll - 1 + 0.5) / 100;

describe('story tables', () => {
    it.each(STORY_QUESTIONS)('%s has 10 rows, all reachable', (q) => {
        expect(STORY_TABLES[q]).toHaveLength(10);
        expect(rollStory(q, () => 0)).toBe(`tables.${q}.1`);
        expect(rollStory(q, () => 0.999999)).toBe(`tables.${q}.10`);
    });

    it('rollStory picks the row by roll', () => {
        const r = rollStory('origin', fixedRng(37));

        expect(r).toBe('tables.origin.4');
    });

    describe.each(LOCALES)('%s texts', (locale) => {
        const messages = locales[locale];

        const keys = [
            ...STORY_QUESTIONS.flatMap((q) =>
                STORY_TABLES[q]
            ),
            ...APPEARANCE_COLOURS.flatMap((c) => [
                `colours.${c}`,
                `hairColours.${c}`,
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
                expect(Object.keys(messages.story[list])).toEqual([
                    ...APPEARANCE_COLOURS,
                ]);
            }
        );

        it('the hair colour fits its sentence in the biography', () => {
            const t = createTranslator({ locale, messages: messages.story });

            const answer = messages.story.hairColours['dark-brown'];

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
