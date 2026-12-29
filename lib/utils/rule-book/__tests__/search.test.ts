import { describe, expect, it } from 'vitest';

import { searchBook } from '@/lib/utils/rule-book/search';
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
            { section: 'lore', block: 2, atom: 1, title: 'North' },
            { section: 'mechanics', block: 1, atom: 1, title: 'Panic' },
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

    it('needs two characters', () => {
        expect(searchBook(sections, 'd')).toEqual([]);
    });
});
