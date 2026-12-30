import { describe, expect, it } from 'vitest';

import { searchBook } from '@/lib/utils/rule-book/search';
import type { RichNode } from '@/types/campaign/scenario';
import type { BookSectionView } from '@/types/rule-book';

const sections: BookSectionView[] = [
    {
        id: 'lore',
        title: 'Lore',
        kind: 'lore',
        chapters: [
            {
                id: 'c',
                title: 'North',
                doc: {
                    type: 'doc',
                    content: [
                        {
                            type: 'paragraph',
                            content: [
                                { type: 'text', text: 'Snow. A dragon sleeps.' },
                            ],
                        },
                    ],
                },
            },
        ],
    },
    {
        id: 'mechanics',
        title: 'Rules',
        kind: 'cards',
        cards: [{ title: 'Panic', gist: 'You freeze', example: 'A dragon roars' }],
    },
];

describe('searchBook', () => {
    it('finds lore and card fields and points at the part', () => {
        expect(searchBook(sections, 'DRAGON')).toEqual([
            {
                section: 'lore',
                block: 2,
                atom: 1,
                title: 'North',
                count: 1,
                snippet: {
                    before: 'Snow. A ',
                    match: 'dragon',
                    after: ' sleeps.',
                },
            },
            {
                section: 'mechanics',
                block: 1,
                atom: 1,
                title: 'Panic',
                count: 1,
                snippet: { before: 'A ', match: 'dragon', after: ' roars' },
            },
        ]);
    });

    it('puts title matches first', () => {
        const cards = (...list: [string, string][]): BookSectionView => ({
            id: 'mechanics',
            title: 'Rules',
            kind: 'cards',
            cards: list.map(([title, gist]) => ({ title, gist })),
        });

        expect(
            searchBook(
                [cards(['Lair', 'after initiative'], ['Initiative', 'd20'])],
                'initiative'
            ).map((hit) => hit.title)
        ).toEqual(['Initiative', 'Lair']);
    });

    it('gives one row per chapter with the number of matches', () => {
        const paragraph = (text: string): RichNode => ({
            type: 'paragraph',
            content: [{ type: 'text', text }],
        });

        const hits = searchBook(
            [
                {
                    id: 'lore',
                    title: 'Lore',
                    kind: 'lore',
                    chapters: [
                        {
                            id: 'a',
                            title: 'Lantern wars',
                            doc: {
                                type: 'doc',
                                content: [
                                    paragraph('A lantern, a lantern.'),
                                    paragraph('One more lantern.'),
                                ],
                            },
                        },
                        {
                            id: 'b',
                            title: 'Peace',
                            doc: {
                                type: 'doc',
                                content: [paragraph('The last lantern.')],
                            },
                        },
                    ],
                },
            ],
            'lantern'
        );

        expect(hits.map(({ title, count }) => [title, count])).toEqual([
            ['Lantern wars', 4],
            ['Peace', 1],
        ]);
    });

    it('needs two characters', () => {
        expect(searchBook(sections, 'd')).toEqual([]);
    });
});

describe('searchBook and text that changes length in lower case', () => {
    it('cuts the snippet at the right letters', () => {
        const [hit] = searchBook(
            [
                {
                    id: 'system',
                    title: 'System',
                    kind: 'cards',
                    cards: [{ title: 'City', gist: 'İİ in the harbour' }],
                },
            ],
            'HARBOUR'
        );

        expect(hit.snippet?.match).toBe('harbour');
    });
});
