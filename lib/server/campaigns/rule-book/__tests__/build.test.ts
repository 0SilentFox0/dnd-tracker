import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { LOCALES } from '@/lib/i18n/config';
import { buildRuleBook } from '@/lib/server/campaigns/rule-book';
import { scaleRules, SECRET } from '@/lib/utils/rules/__tests__/fixtures/scale-payment';
import { parseRules } from '@/lib/utils/rules/schema';
import { PRESETS } from '@/lib/utils/rules/systems/catalog';
import en from '@/messages/en/rules.json';
import uk from '@/messages/uk/rules.json';
import type { CampaignLore } from '@/types/campaign/lore';
import type { RichNode } from '@/types/campaign/scenario';
import type { BookSectionView } from '@/types/rule-book';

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

const cards = (book: BookSectionView[], id: string) => {
    const found = section(book, id);

    return found?.kind === 'cards' ? found.cards : [];
};

const titles = (book: BookSectionView[], id: string) =>
    cards(book, id).map((c) => c.title);

const book = (rules: object) => buildRuleBook({ ...base, ...rules }, 'uk');

/** A message key or an unfilled placeholder that reached the text */
const RAW =
    /(abilityRegistry|abilityText|ruleBook\w*|gameTerms|rules|summary)\.[a-z]|\{[a-zA-Z]|undefined|\[object/;

describe('the rule book', () => {
    it('of a campaign with no rules of its own tells the system and its numbers', async () => {
        const out = await buildRuleBook(base, 'uk');

        expect(titles(out, 'system')[0]).toBe('D&D 5e');
        expect(section(out, 'settings')).toBeDefined();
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

        const entry = cards(out, 'mechanics').find(
            (c) => c.title === 'Whispers'
        );

        expect(entry).toEqual({
            title: 'Whispers',
            gist: 'Подробиці знає ДМ',
            secret: true,
        });
        expect(titles(out, 'mechanics')).toContain('Fatigue');
        expect(section(out, 'scales')).toBeUndefined();
        expect(JSON.stringify(out)).not.toMatch(
            /Gloomtide|Dread grows|doom|Unlisted|Hidden hand|-id"/
        );
    });

    it('keeps the note of a secret mechanic to the DM', async () => {
        const out = await book({
            scales: scaleRules('dm').scales,
            customMechanics: {
                list: [
                    onScale('s', 'Whispers', 'doom', { playerNote: 'SECRET' }),
                ],
            },
        });

        expect(titles(out, 'mechanics')).toContain('Whispers');
        expect(JSON.stringify(out)).not.toContain('SECRET');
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

const layers = (over: object) => ({
    magicLayers: { ...parseRules(base).magicLayers, ...over },
});

const roll = {
    bonus: 'spellAttack',
    atLeast: 12,
    perLevel: 2,
    fromLevel: 3,
    rolls: 'player',
    onFail: { cost: 'half', effects: [] },
};

const magicText = async (rules: object, locale: 'uk' | 'en') =>
    JSON.stringify(
        section(await buildRuleBook({ ...base, ...rules }, locale), 'magic') ??
            null
    );

describe('the magic section of the book', () => {
    it('is absent while spells are cast as the system does', async () => {
        const out = await book(layers({}));

        expect(section(out, 'magic')).toBeUndefined();
    });

    const cases: Array<[string, object]> = [
        ['mana', { payment: 'mana', shortfall: 'health' }],
        [
            'mana by formula',
            {
                payment: 'mana',
                mana: { ...parseRules(base).magicLayers.mana, name: 'Flow' },
                recovery: { short: 4, perRound: 2, start: 'empty' },
            },
        ],
        ['copies', { payment: 'copies' }],
        ['charges', { payment: 'charges' }],
        ['health', { payment: 'health' }],
        ['none', { payment: 'none' }],
        ['a roll only', { roll }],
        ['a flat roll', { roll: { ...roll, bonus: 5 } }],
    ];

    it.each(LOCALES.flatMap((l) => cases.map(([n, c]) => [l, n, c] as const)))(
        'reads in words (%s, %s)',
        async (locale, _name, over) => {
            const text = await magicText(layers(over), locale);

            expect(text).not.toBe('null');
            expect(text).not.toMatch(RAW);
        }
    );

    it('tells the price by level and the recovery', async () => {
        const text = await magicText(
            layers({
                payment: 'mana',
                recovery: { short: 'half', perRound: 3, start: 'full' },
            }),
            'en'
        );

        expect(text).toContain('1: 2; 2: 3');
        expect(text).toContain('A short rest returns half');
        expect(text).toContain('3 returns every round');
    });

    it.each(LOCALES)('names a scale everyone sees (%s)', async (locale) => {
        const rules = scaleRules('all');

        const text = await magicText(
            { scales: rules.scales, magicLayers: rules.magicLayers },
            locale
        );

        expect(text).toContain('Gloomtide');
        expect(text).toContain('37');
        expect(text).not.toMatch(RAW);
    });

    it.each(LOCALES)('tells nothing of a DM scale (%s)', async (locale) => {
        for (const over of [{}, { enabled: false }]) {
            const rules = scaleRules('dm', over);

            const text = await magicText(
                {
                    scales: rules.scales,
                    magicLayers: { ...rules.magicLayers, roll },
                },
                locale
            );

            expect(text).not.toMatch(SECRET);
            expect(text).not.toMatch(RAW);
            expect(text).toContain(
                locale === 'uk' ? 'Подробиці' : 'DM knows'
            );
        }
    });
});

describe('rule book: settings that are words', () => {
    it('tells the long rest and how initiative is found', async () => {
        const out = await book({
            outOfCombat: {
                persistResources: true,
                longRestHitDice: 'all',
            },
            classes: { enabled: true },
            initiative: { mode: 'roll' },
        });

        const text = JSON.stringify(section(out, 'settings'));

        expect(text).toContain('Гра сама кидає d20');
        expect(text).toContain('всі кубики хітів');
        expect(text).not.toContain('DMG');
    });

    it('says nothing of rests while nothing is kept between battles', async () => {
        const out = await book({
            outOfCombat: { persistResources: false },
        });

        expect(JSON.stringify(section(out, 'settings'))).not.toContain(
            'відпочинок повертає'
        );
    });
});

describe('the magic section of a base that prices by weight', () => {
    const wfrp = {
        system: { key: 'wfrp', modules: ['wfrpmagic'] },
    };

    const text = async (over: object, locale: 'uk' | 'en') =>
        JSON.stringify(
            section(
                await buildRuleBook({ ...wfrp, ...layers(over) }, locale),
                'magic'
            ) ?? null
        );

    it.each(LOCALES)('tells the rate, not the level tables (%s)', async (l) => {
        const out = await text(
            { payment: 'mana', shortfall: 'health', roll },
            l
        );

        expect(out).toContain(l === 'uk' ? 'Складність' : 'Casting number');
        expect(out).toContain(l === 'uk' ? 'половину ціни' : 'half the price');
        expect(out).toContain('0.5');
        expect(out).not.toContain('1: 2; 2: 3');
        expect(out).not.toMatch(
            l === 'uk' ? /слот|Короткий|рівн/ : /slot|short rest|level/i
        );
        expect(out).not.toMatch(RAW);
    });

    it('says nothing of a payment left from another base', async () => {
        expect(await text({ payment: 'copies', roll }, 'en')).toBe('null');
    });
});

describe('the lore of the book', () => {
    const para = (text: string): RichNode => ({
        type: 'paragraph',
        content: [{ type: 'text', text }],
    });

    const lore: CampaignLore = {
        version: 1,
        chapters: [
            {
                id: 'world',
                template: 'world',
                title: '',
                doc: {
                    type: 'doc',
                    content: [
                        para('Open sea'),
                        {
                            type: 'paragraph',
                            content: [
                                {
                                    type: 'text',
                                    text: 'SECRET',
                                    marks: [{ type: 'secret' }],
                                },
                            ],
                        },
                    ],
                },
            },
            {
                id: 'history',
                template: 'history',
                title: '',
                doc: { type: 'doc', content: [] },
            },
        ],
    };

    it('comes first, without secrets and empty chapters', async () => {
        const out = await buildRuleBook(base, 'uk', lore);

        expect(out[0]).toMatchObject({
            id: 'lore',
            title: 'Лор світу',
            kind: 'lore',
            chapters: [{ id: 'world', title: 'Про світ' }],
        });
        expect(out.slice(1)).toEqual(await buildRuleBook(base, 'uk'));
        expect(JSON.stringify(out)).not.toContain('SECRET');
    });

    it('is absent while nothing is written', async () => {
        const out = await buildRuleBook(base, 'uk', {
            version: 0,
            chapters: lore.chapters.slice(1),
        });

        expect(section(out, 'lore')).toBeUndefined();
    });
});

describe('a critical branch of a check in a base without degrees', () => {
    it('is told with a note that it will not run', async () => {
        const out = await book({
            customMechanics: {
                list: [
                    mechanic('c', 'Nerve', {
                        ability: {
                            id: 'c',
                            name: 'Nerve',
                            trigger: { event: 'turnStart' },
                            effects: [
                                {
                                    kind: 'check',
                                    dice: '1d20',
                                    atLeast: 10,
                                    success: [],
                                    criticalFailure: [{ kind: 'extraTurn' }],
                                },
                            ],
                        },
                    }),
                ],
            },
        });

        expect(JSON.stringify(cards(out, 'mechanics'))).toContain(
            'критичні гілки не спрацюють'
        );
    });
});
