import { describe, expect, it } from 'vitest';

import { HELP_ARTICLES } from '@/lib/onboarding/help';
import {
    buildHelpDocs,
    docsForPath,
    type HelpDoc,
    searchHelp,
} from '@/lib/utils/help';
import messages from '@/messages/uk/help.json';

const doc = (slug: string, over: Partial<HelpDoc> = {}): HelpDoc => ({
    slug,
    title: slug,
    keywords: '',
    summary: '',
    headings: [],
    body: '',
    audience: 'all',
    area: 'start',
    pages: [],
    ...over,
});

const slugs = (hits: { slug: string }[]) => hits.map((h) => h.slug);

const real = buildHelpDocs(messages, HELP_ARTICLES);

describe('buildHelpDocs', () => {
    it('collects headings and block texts', () => {
        const [built] = buildHelpDocs(
            {
                a: {
                    title: 'A',
                    sections: {
                        s0: {
                            heading: 'H',
                            b0: 'first',
                            b1: { i0: 'second', i1: 'third' },
                        },
                    },
                },
            },
            [
                {
                    slug: 'a',
                    area: 'start',
                    audience: 'all',
                    icon: 'home',
                    sections: [
                        {
                            icon: 'home',
                            blocks: [
                                { kind: 'p' },
                                { kind: 'list', count: 2 },
                            ],
                        },
                    ],
                },
            ]
        );

        expect(built.headings).toEqual(['H']);
        expect(built.body).toBe('first second third');
    });

    it('covers every registered article', () => {
        expect(real).toHaveLength(HELP_ARTICLES.length);
    });
});

describe('searchHelp', () => {
    it('ranks a title match above a body match', () => {
        const docs = [
            doc('b', { body: 'туман війни' }),
            doc('t', { title: 'Туман' }),
        ];

        expect(slugs(searchHelp(docs, 'туман'))).toEqual(['t', 'b']);
    });

    it('requires every word to match', () => {
        const docs = [
            doc('one', { body: 'туман' }),
            doc('two', { title: 'Туман', body: 'на карті' }),
        ];

        expect(slugs(searchHelp(docs, 'туман карті'))).toEqual(['two']);
    });

    it('puts an exact title first', () => {
        const docs = [
            doc('long', { title: 'Бій бій', keywords: 'бій' }),
            doc('exact', { title: 'Бій' }),
        ];

        expect(slugs(searchHelp(docs, 'бій'))[0]).toBe('exact');
    });

    it('matches short words only at a word start', () => {
        const docs = [doc('a', { body: 'карта' })];

        expect(searchHelp(docs, 'рт')).toEqual([]);
        expect(searchHelp(docs, 'арт')).toHaveLength(1);
    });

    it('finds another case of a word', () => {
        const docs = [doc('a', { body: 'дія закляття' })];

        expect(slugs(searchHelp(docs, 'закляттям'))).toEqual(['a']);
    });

    it('treats apostrophe variants as equal', () => {
        const docs = [doc('a', { body: "п'ять кубиків" })];

        expect(searchHelp(docs, 'п’ять')).toHaveLength(1);
        expect(searchHelp(docs, "п'ять")).toHaveLength(1);
    });

    it('finds a Ukrainian article through English keywords', () => {
        expect(slugs(searchHelp(real, 'fog'))).toContain('dm-world-map');
    });

    it('boosts the role to break a tie', () => {
        const docs = [
            doc('dm', { audience: 'dm', body: 'кубик' }),
            doc('pl', { audience: 'player', body: 'кубик' }),
        ];

        expect(slugs(searchHelp(docs, 'кубик'))).toEqual(['dm', 'pl']);
        expect(slugs(searchHelp(docs, 'кубик', 'player'))).toEqual([
            'pl',
            'dm',
        ]);
    });

    it('returns nothing for a blank query or no match', () => {
        expect(searchHelp(real, '   ')).toEqual([]);
        expect(searchHelp(real, 'qqqqqqqqqq')).toEqual([]);
    });

    it('does not throw on regex characters', () => {
        for (const query of ['(', '[', '\\']) {
            expect(() => searchHelp(real, query)).not.toThrow();
        }
    });

    it('cuts the snippet from the original text', () => {
        const docs = [
            doc('a', { body: 'Відкрий   Туман\n\nВійни на карті' }),
        ];

        expect(searchHelp(docs, 'туман')[0].snippet).toEqual({
            before: 'Відкрий ',
            match: 'Туман',
            after: ' Війни на карті',
        });
    });

    it('has no snippet when only title or keywords matched', () => {
        const docs = [doc('a', { title: 'Туман', keywords: 'fog' })];

        expect(searchHelp(docs, 'туман fog')[0].snippet).toBeNull();
    });
});

describe('docsForPath', () => {
    it('matches dynamic segments', () => {
        expect(
            slugs(docsForPath(real, '/campaigns/x/dm/battles'))
        ).toContain('dm-battle');
    });

    it('prefers the most specific pattern and returns at most three', () => {
        const docs = [
            doc('any', { pages: ['/c/[id]'] }),
            doc('new', { pages: ['/c/new'] }),
            doc('x', { pages: ['/c/[id]'] }),
            doc('y', { pages: ['/c/[id]'] }),
        ];

        expect(slugs(docsForPath(docs, '/c/new'))).toEqual([
            'new',
            'any',
            'x',
        ]);
    });

    it('suggests the battle articles of the role on the live battle screen', () => {
        const live = (role: 'dm' | 'player') =>
            slugs(docsForPath(real, '/campaigns/x/battles/y', role));

        expect(live('dm')).toEqual([
            'dm-battle',
            'dm-battle-plan',
            'dm-soundboard',
        ]);
        expect(live('player')).toEqual(['player-battle']);
    });

    it('falls back to the quickstart of the role', () => {
        expect(slugs(docsForPath(real, '/nowhere', 'player'))).toEqual([
            'player-quickstart',
        ]);
        expect(slugs(docsForPath(real, '/nowhere', 'dm'))).toEqual([
            'dm-quickstart',
        ]);
    });
});
