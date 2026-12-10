import { describe, expect, it } from 'vitest';

import type { TranslationsV2 } from '../keys';
import { localizeProfile, profileKeyed } from '../profile';

const text = (t: string, marks?: unknown[]) => ({
    type: 'text',
    text: t,
    ...(marks && { marks }),
});

interface Node {
    type?: string;
    marks?: unknown[];
    content?: Node[];
    text?: string;
    attrs?: Record<string, unknown>;
}

const profile: {
    lore: { type: string; content: Node[] };
    facts: { tags: string[]; fields: unknown[]; text: unknown };
    gallery: string[];
} = {
    lore: {
        type: 'doc',
        content: [
            {
                type: 'heading',
                attrs: { level: 2 },
                content: [text('Overview')],
            },
            {
                type: 'paragraph',
                content: [
                    text('Goblins lurk '),
                    text('in caves', [
                        { type: 'link', attrs: { href: 'https://x.test/cave' } },
                    ]),
                ],
            },
            {
                type: 'image',
                attrs: { src: 'https://x.test/a.png', alt: 'A goblin', caption: '' },
            },
        ],
    },
    facts: {
        tags: ['Humanoid', '42'],
        fields: [{ key: 'Habitat', value: 'Caves and ruins' }],
        text: { type: 'doc', content: [{ type: 'paragraph', content: [text('Run away')] }] },
    },
    gallery: [],
};

const tr: TranslationsV2 = {
    'unitProfiles/goblin/lore.content[0].content[0].text': { text: 'Огляд', en: 'Overview' },
    'unitProfiles/goblin/lore.content[1].content[1].text': { text: 'у печерах', en: 'in caves' },
    'unitProfiles/goblin/lore.content[2].attrs.alt': { text: 'Гоблін', en: 'A goblin' },
    'unitProfiles/goblin/facts.tags[0]': { text: 'Гуманоїд', en: 'Humanoid' },
    'unitProfiles/goblin/facts.fields[0].key': { text: 'Місце', en: 'Habitat' },
    'unitProfiles/goblin/facts.fields[0].value': { text: 'Печери', en: 'Caves and ruins' },
    'unitProfiles/goblin/facts.text.content[0].content[0].text': { text: 'Тікай', en: 'Run away' },
};

describe('profileKeyed', () => {
    const keyed = profileKeyed('goblin', profile);

    it('lists text nodes, image alt, tags and fields, with classes', () => {
        expect(keyed.map((k) => [k.fieldPath, k.cls])).toEqual([
            ['lore.content[0].content[0].text', 'd'],
            ['lore.content[1].content[0].text', 'd'],
            ['lore.content[1].content[1].text', 'd'],
            ['lore.content[2].attrs.alt', 'd'],
            ['facts.tags[0]', 'n'],
            ['facts.fields[0].key', 'n'],
            ['facts.fields[0].value', 'd'],
            ['facts.text.content[0].content[0].text', 'd'],
        ]);
        expect(keyed[0].key).toBe('unitProfiles/goblin/lore.content[0].content[0].text');
    });

    it('skips types, hrefs, urls and non-prose strings', () => {
        const all = keyed.map((k) => k.en);

        expect(all).not.toContain('https://x.test/cave');
        expect(all).not.toContain('https://x.test/a.png');
        expect(all).not.toContain('42');
        expect(all).not.toContain('paragraph');
    });
});

describe('localizeProfile', () => {
    it('translates covered strings and keeps structure, marks and attrs', () => {
        const out = localizeProfile('goblin', profile, tr);

        expect(out.facts.tags).toEqual(['Гуманоїд', '42']);
        expect(out.facts.fields).toEqual([{ key: 'Місце', value: 'Печери' }]);
        expect(out.lore.content[0]?.content?.[0]?.text).toBe('Огляд');
        expect(out.lore.content[1]?.content?.[1]).toEqual(
            text('у печерах', [{ type: 'link', attrs: { href: 'https://x.test/cave' } }])
        );
        expect(out.lore.content[2]?.attrs).toEqual({
            src: 'https://x.test/a.png',
            alt: 'Гоблін',
            caption: '',
        });
        expect(out.gallery).toEqual([]);
    });

    it('falls back to English for missing entries and applies stale ones', () => {
        const out = localizeProfile('goblin', profile, tr);

        expect(out.lore.content[1]?.content?.[0]?.text).toBe('Goblins lurk ');

        const stale = localizeProfile(
            'goblin',
            profile,
            { 'unitProfiles/goblin/facts.tags[0]': { text: 'Старий', en: 'Old en' } }
        );

        expect(stale.facts.tags[0]).toBe('Старий');
    });

    it('leaves a profile untouched for an unknown slug', () => {
        expect(localizeProfile('orc', profile, tr)).toEqual(profile);
    });

    it('does not mutate the input', () => {
        const copy = JSON.parse(JSON.stringify(profile));

        localizeProfile('goblin', profile, tr);

        expect(profile).toEqual(copy);
    });

    it('uses the spellProfiles namespace when asked', () => {
        const keys = profileKeyed('fireball', profile, 'spellProfiles').map(
            (e) => e.key
        );

        expect(keys.length).toBeGreaterThan(0);
        expect(keys.every((k) => k.startsWith('spellProfiles/fireball/'))).toBe(true);

        const out = localizeProfile(
            'fireball',
            profile,
            { 'spellProfiles/fireball/facts.tags[0]': { text: 'Х', en: profile.facts.tags[0] } },
            'spellProfiles'
        );

        expect(out.facts.tags[0]).toBe('Х');
        expect(localizeProfile('fireball', profile, { 'spellProfiles/fireball/facts.tags[0]': { text: 'Х', en: profile.facts.tags[0] } })).toEqual(profile);
    });
});
