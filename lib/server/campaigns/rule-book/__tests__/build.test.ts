import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { LOCALES } from '@/lib/i18n/config';
import { buildRuleBook } from '@/lib/server/campaigns/rule-book';
import { scaleRules } from '@/lib/test/scale-payment';
import { PRESETS } from '@/lib/utils/rules/systems/catalog';
import en from '@/messages/en/rules.json';
import uk from '@/messages/uk/rules.json';
import type { BookSectionView } from '@/types/rules-share';

// the setup replaces the translator with one that returns keys
vi.unmock('@/lib/i18n/translate/translator');

const mechanic = (id: string, name: string, over: object = {}) => ({
    id,
    name,
    enabled: true,
    appliesTo: 'all',
    ability: {
        id,
        name,
        trigger: { event: 'turnStart' },
        effects: [{ kind: 'heal', amount: 1, target: 'self' }],
    },
    ...over,
});

const onScale = (id: string, name: string, scale: string, over = {}) => ({
    ...mechanic(id, name, over),
    ability: {
        id,
        name,
        trigger: { event: 'turnStart' },
        effects: [
            {
                kind: 'changeScale',
                scale,
                amount: 1,
                target: 'self',
                op: 'add',
            },
        ],
    },
});

const base = { system: { key: 'dnd5e' } };

const section = (book: BookSectionView[], id: string) =>
    book.find((s) => s.id === id);

const titles = (book: BookSectionView[], id: string) =>
    section(book, id)?.entries.map((e) => e.title) ?? [];

const book = (rules: object) => buildRuleBook({ ...base, ...rules }, 'uk');

/** A message key or an unfilled placeholder that reached the text */
const RAW =
    /(abilityRegistry|abilityText|ruleBook|gameTerms|rules|summary)\.[a-z]|\{[a-zA-Z]|undefined|\[object/;

describe('the rule book', () => {
    it('of a campaign with no rules of its own tells the system and its numbers', async () => {
        const out = await buildRuleBook(base, 'uk');

        expect(titles(out, 'system')[0]).toBe('D&D 5e');
        expect(section(out, 'settings')?.collapsed).toBe(true);
        expect(section(out, 'scales')).toBeUndefined();
        expect(section(out, 'conditions')).toBeUndefined();
    });

    it('leaves out what is switched off', async () => {
        const rules = scaleRules('all', { enabled: false });

        const out = await book({
            scales: rules.scales,
            customMechanics: {
                list: [mechanic('off', 'Sleeping', { enabled: false })],
            },
        });

        expect(JSON.stringify(out)).not.toMatch(/Gloomtide|Sleeping/);
    });

    it('tells a visible scale, a mechanic and a condition', async () => {
        const out = await book({
            scales: scaleRules('all', { description: 'Dread grows' }).scales,
            customMechanics: { list: [mechanic('m', 'Fatigue')] },
            conditions: {
                custom: [
                    {
                        key: 'custom:x',
                        name: 'Hexed',
                        description: 'Bad luck',
                        markers: [],
                    },
                ],
            },
        });

        expect(titles(out, 'scales')).toEqual(['Gloomtide']);
        expect(titles(out, 'mechanics')).toContain('Fatigue');
        expect(titles(out, 'conditions')).toEqual(['Hexed']);
        expect(JSON.stringify(out)).toContain('Dread grows');
    });

    it('names a mechanic on a hidden scale and nothing else about it', async () => {
        const out = await book({
            scales: scaleRules('dm', { description: 'Dread grows' }).scales,
            customMechanics: {
                list: [
                    onScale('secret-id', 'Whispers', 'doom'),
                    onScale('quiet-id', 'Unlisted', 'doom', { inBook: false }),
                    mechanic('open-id', 'Fatigue'),
                    mechanic('hand-id', 'Hidden hand', { inBook: false }),
                ],
            },
        });

        const entry = section(out, 'mechanics')?.entries.find(
            (e) => e.title === 'Whispers'
        );

        expect(entry).toEqual({
            title: 'Whispers',
            lines: ['Подробиці знає ДМ'],
        });
        expect(titles(out, 'mechanics')).toContain('Fatigue');
        expect(section(out, 'scales')).toBeUndefined();
        expect(JSON.stringify(out)).not.toMatch(
            /Gloomtide|Dread grows|doom|Unlisted|Hidden hand|-id"/
        );
    });

    it('is plain text whatever the DM typed', async () => {
        const name = `<script>${'a'.repeat(40)}`;

        const out = await book({
            customMechanics: { list: [mechanic('m', name)] },
        });

        expect(titles(out, 'mechanics')).toContain(name);
    });

    it.each(
        Object.keys(PRESETS).flatMap((key) =>
            LOCALES.map((locale) => [key, locale] as const)
        )
    )('of %s in %s has no raw keys and no hidden tables', async (key, locale) => {
        const out = await buildRuleBook({ system: { key } }, locale);

        expect(section(out, 'system')).toBeDefined();
        expect(JSON.stringify(out)).not.toMatch(RAW);
        expect(titles(out, 'settings')).not.toContain(
            locale === 'uk' ? uk.mechanics.tables.label : en.mechanics.tables.label
        );
    });
});
